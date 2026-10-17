import { MarkdownImplicitCloseHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';
import { MarkdownTag } from '../../entity/MarkdownBlockType.js';

export class ListHandler implements MarkdownImplicitCloseHandler {
  readonly priority = 13;
  readonly name = 'ListHandler';

  private inList = false;
  private isOrdered = false;
  private startNumber = 1;

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    // Unordered: - or * followed by space
    if (/^[\-\*]\s+/.test(trimmed)) return true;
    // Ordered: 1. 2. followed by space
    if (/^\d+\.\s+/.test(trimmed)) return true;
    return false;
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();

    const isBullet = /^[\-\*]\s+/.test(trimmed);
    const orderMatch = trimmed.match(/^(\d+)\.\s+/);

    if (isBullet || orderMatch) {
      const isCurrOrdered = !isBullet;
      const startNum = orderMatch ? Number(orderMatch[1]) : 1;

      if (!this.inList || this.isOrdered !== isCurrOrdered) {
        if (this.inList) {
          this.close(context);
        }
        context.closeImplicitBlocks(this);
        this.inList = true;
        this.isOrdered = isCurrOrdered;
        this.startNumber = startNum;

        context.emitTag({
          name: 'list',
          isStart: true,
          attributes: { isOrdered: this.isOrdered, start: this.startNumber }
        });
      }

      const content = isBullet ? trimmed.replace(/^[\-\*]\s+/, '') : trimmed.replace(/^\d+\.\s+/, '');

      context.emitTag({ name: 'listItem', isStart: true });
      context.emitTag({ name: 'paragraph', isStart: true, text: content });
      context.emitTag({ name: 'paragraph', isStart: false, text: content });
      context.emitTag({ name: 'listItem', isStart: false });
      return true;
    }

    return false;
  }

  isOpen(): boolean {
    return this.inList;
  }

  close(context: MarkdownParserContext): MarkdownTag[] {
    if (this.inList) {
      this.inList = false;
      const tag: MarkdownTag = {
        name: 'list',
        isStart: false,
        attributes: { isOrdered: this.isOrdered, start: this.startNumber }
      };
      context.emitTag(tag);
      return [tag];
    }
    return [];
  }
}
