import { MarkdownImplicitCloseHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';
import { MarkdownTag } from '../../entity/MarkdownBlockType.js';

export class BlockquoteHandler implements MarkdownImplicitCloseHandler {
  readonly priority = 11;
  readonly name = 'BlockquoteHandler';

  private inQuote = false;
  private buffer: string[] = [];

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    return trimmed.startsWith('>');
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();

    if (trimmed.startsWith('>')) {
      if (!this.inQuote) {
        context.closeImplicitBlocks();
        this.inQuote = true;
        this.buffer = [];
        context.emitTag({ name: 'blockquote', isStart: true });
      }

      const quoteContent = trimmed.replace(/^>\s?/, '');
      this.buffer.push(quoteContent);
      return true;
    }

    if (this.inQuote) {
      this.close(context);
    }
    return false;
  }

  isOpen(): boolean {
    return this.inQuote;
  }

  close(context: MarkdownParserContext): MarkdownTag[] {
    if (this.inQuote) {
      this.inQuote = false;
      const tag: MarkdownTag = {
        name: 'blockquote',
        isStart: false,
        text: this.buffer.join('\n')
      };
      context.emitTag(tag);
      this.buffer = [];
      return [tag];
    }
    return [];
  }

  reset(): void {
    this.inQuote = false;
    this.buffer = [];
  }
}
