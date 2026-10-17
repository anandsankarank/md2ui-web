import { MarkdownImplicitCloseHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';
import { MarkdownTag } from '../../entity/MarkdownBlockType.js';

export class ParagraphHandler implements MarkdownImplicitCloseHandler {
  readonly priority = 20;
  readonly name = 'ParagraphHandler';

  private inParagraph = false;
  private lines: string[] = [];

  canHandle(_line: string, _context: MarkdownParserContext): boolean {
    return true; // Fallback handler claims any remaining non-empty line
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      if (this.inParagraph) {
        this.close(context);
      }
      return false;
    }

    if (!this.inParagraph) {
      context.closeImplicitBlocks(this);
      this.inParagraph = true;
      this.lines = [];
      context.emitTag({ name: 'paragraph', isStart: true });
    }

    // Check for hard line break: trailing \ or 2 trailing spaces
    const hasHardBreak = line.endsWith('\\') || line.endsWith('  ');
    let cleanLine = line;
    if (line.endsWith('\\')) {
      cleanLine = line.slice(0, -1);
    }

    this.lines.push(cleanLine.trimEnd());
    if (hasHardBreak) {
      this.lines.push('\n');
    }

    return true;
  }

  isOpen(): boolean {
    return this.inParagraph;
  }

  close(context: MarkdownParserContext): MarkdownTag[] {
    if (this.inParagraph) {
      this.inParagraph = false;
      const fullText = this.lines.join(' ').replace(/\s*\n\s*/g, '\n');
      const tag: MarkdownTag = {
        name: 'paragraph',
        isStart: false,
        text: fullText
      };
      context.emitTag(tag);
      this.lines = [];
      return [tag];
    }
    return [];
  }
}
