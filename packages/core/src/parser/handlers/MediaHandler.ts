import { MarkdownImplicitCloseHandler, MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';

export class MediaHandler implements MarkdownLineHandler, MarkdownImplicitCloseHandler {
  readonly priority = 6;
  readonly name = 'MediaHandler';

  private inMediaBlock = false;
  private currentKind: 'video' | 'audio' | 'embed' = 'video';
  private currentUrl = '';
  private currentTitle = '';
  private currentAttributes: Record<string, string> = {};

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    if (this.inMediaBlock) return true;
    if (!trimmed.startsWith(':::')) return false;

    const after = trimmed.slice(3).trim().toLowerCase();
    return after.startsWith('video') || after.startsWith('audio') || after.startsWith('embed');
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();

    if (this.inMediaBlock) {
      if (trimmed === ':::') {
        this.emitMedia(context);
        this.inMediaBlock = false;
        return true;
      }

      if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/')) {
        this.currentUrl = trimmed;
        return true;
      }

      const colonIdx = trimmed.indexOf(':');
      if (colonIdx !== -1) {
        const key = trimmed.slice(0, colonIdx).trim().toLowerCase();
        const rawVal = trimmed.slice(colonIdx + 1).trim();
        const cleanVal = rawVal.replace(/^["']|["']$/g, '');

        if (key === 'title' || key === 'caption') {
          this.currentTitle = cleanVal;
        } else if (key === 'url' || key === 'src') {
          this.currentUrl = cleanVal;
        } else if (key === 'http' || key === 'https') {
          this.currentUrl = trimmed;
        } else {
          this.currentAttributes[key] = cleanVal;
        }
        return true;
      }

      const lower = trimmed.toLowerCase();
      if (lower === 'loop' || lower === 'autoplay' || lower === 'muted' || lower === 'controls') {
        this.currentAttributes[lower] = 'true';
      } else if (!this.currentTitle && trimmed) {
        this.currentTitle = trimmed;
      }
      return true;
    }

    if (!trimmed.startsWith(':::')) return false;
    const after = trimmed.slice(3).trim();
    const lower = after.toLowerCase();

    let kind: 'video' | 'audio' | 'embed' = 'video';
    let prefixLen = 5;
    if (lower.startsWith('video')) {
      kind = 'video';
      prefixLen = 5;
    } else if (lower.startsWith('audio')) {
      kind = 'audio';
      prefixLen = 5;
    } else if (lower.startsWith('embed')) {
      kind = 'embed';
      prefixLen = 5;
    } else {
      return false;
    }

    let remainder = after.slice(prefixLen).trim();
    let isSingleLine = false;
    if (remainder.endsWith(':::')) {
      remainder = remainder.slice(0, -3).trim();
      isSingleLine = true;
    }

    const attributes = this.parseAttributes(remainder);
    let url = attributes['src'] || attributes['url'] || '';
    let title = attributes['title'] || attributes['caption'] || '';

    if (!url && remainder) {
      const tokens = remainder.split(/\s+/).filter(Boolean);
      const first = tokens[0];
      if (first && !first.includes('=')) {
        url = first.replace(/^["']|["']$/g, '');
      }
    }

    if (isSingleLine) {
      context.closeImplicitBlocks();
      this.emitMediaTag(context, kind, url, title, attributes);
      return true;
    }

    context.closeImplicitBlocks();
    this.inMediaBlock = true;
    this.currentKind = kind;
    this.currentUrl = url;
    this.currentTitle = title;
    this.currentAttributes = attributes;
    return true;
  }

  isOpen(): boolean {
    return this.inMediaBlock;
  }

  close(context: MarkdownParserContext): any[] {
    if (this.inMediaBlock) {
      this.emitMedia(context);
      this.inMediaBlock = false;
    }
    return [];
  }

  private emitMedia(context: MarkdownParserContext): void {
    this.emitMediaTag(
      context,
      this.currentKind,
      this.currentUrl,
      this.currentTitle,
      this.currentAttributes
    );
  }

  private emitMediaTag(
    context: MarkdownParserContext,
    kind: 'video' | 'audio' | 'embed',
    url: string,
    title: string,
    attributes: Record<string, string>
  ): void {
    const mediaAttrs: Record<string, any> = {
      mediaType: kind,
      url,
      alt: title,
      ...attributes
    };

    context.emitTag({
      name: 'media',
      isStart: true,
      attributes: mediaAttrs
    });

    context.emitTag({
      name: 'media',
      isStart: false,
      attributes: mediaAttrs
    });
  }

  private parseAttributes(raw: string): Record<string, string> {
    const attrs: Record<string, string> = {};
    const regex = /(\w[\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(raw)) !== null) {
      const key = match[1].toLowerCase();
      const val = match[2] ?? match[3] ?? match[4] ?? '';
      attrs[key] = val;
    }
    return attrs;
  }
}
