import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';

export class ImageHandler implements MarkdownLineHandler {
  readonly priority = 17;
  readonly name = 'ImageHandler';

  private static readonly IMAGE_REGEX = /^!\[([^\]]*)\]\(((?:[^()]+|\([^()]*\))*)\)(?:\s*\{([^}]*)\})?$/;

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    return ImageHandler.IMAGE_REGEX.test(trimmed);
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    context.closeImplicitBlocks();
    const trimmed = line.trim();
    const match = trimmed.match(ImageHandler.IMAGE_REGEX);
    if (!match) return false;

    const rawAlt = match[1];
    const url = match[2].trim();
    const attrStr = match[3];

    // Parse attributes inside {...}
    const attributes: Record<string, string> = {};
    if (attrStr) {
      const attrRegex = /([a-zA-Z0-9_-]+)(?:[:=](?:"([^"]*)"|'([^']*)'|([^\s,{}]+)))?/g;
      let attrMatch: RegExpExecArray | null;
      while ((attrMatch = attrRegex.exec(attrStr)) !== null) {
        const key = attrMatch[1];
        const val = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? 'true';
        attributes[key] = val;
      }
    }

    // Normalize shape/style and fit/objectFit attributes
    if (attributes.shape && !attributes.style) {
      attributes.style = attributes.shape;
    }
    if (attributes.fit && !attributes.objectFit) {
      attributes.objectFit = attributes.fit;
    }

    let mediaType: 'image' | 'video' | 'audio' | 'embed' = 'image';
    let cleanAlt = rawAlt.trim();

    const videoPrefixMatch = cleanAlt.match(/^video(?::\s*["']?(.*?)["']?)?$/i);
    const audioPrefixMatch = cleanAlt.match(/^audio(?::\s*["']?(.*?)["']?)?$/i);
    const embedPrefixMatch = cleanAlt.match(/^embed(?::\s*["']?(.*?)["']?)?$/i);

    if (videoPrefixMatch) {
      mediaType = 'video';
      cleanAlt = videoPrefixMatch[1] || 'Video';
    } else if (audioPrefixMatch) {
      mediaType = 'audio';
      cleanAlt = audioPrefixMatch[1] || 'Audio';
    } else if (embedPrefixMatch) {
      mediaType = 'embed';
      cleanAlt = embedPrefixMatch[1] || 'Embed';
    } else if (cleanAlt.toLowerCase() === 'video') {
      mediaType = 'video';
    } else if (cleanAlt.toLowerCase() === 'audio') {
      mediaType = 'audio';
    } else if (cleanAlt.toLowerCase() === 'embed') {
      mediaType = 'embed';
    } else {
      // Auto-detect by URL extension or domain
      const cleanUrl = url.split('?')[0].toLowerCase();
      if (/\.(mp4|mov|m3u8|webm)$/i.test(cleanUrl)) {
        mediaType = 'video';
      } else if (/\.(mp3|m4a|wav|aac|ogg)$/i.test(cleanUrl)) {
        mediaType = 'audio';
      } else if (/^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be|vimeo\.com)\//i.test(url)) {
        mediaType = 'embed';
      }
    }

    if (!cleanAlt) {
      cleanAlt = mediaType === 'image' ? 'Image' : (mediaType.charAt(0).toUpperCase() + mediaType.slice(1));
    }

    const tagAttrs: Record<string, string> = {
      alt: cleanAlt,
      url,
      mediaType,
      ...attributes
    };

    context.emitTag({
      name: mediaType === 'image' ? 'image' : 'media',
      isStart: true,
      attributes: tagAttrs
    });
    context.emitTag({
      name: mediaType === 'image' ? 'image' : 'media',
      isStart: false,
      attributes: tagAttrs
    });
    return true;
  }
}
