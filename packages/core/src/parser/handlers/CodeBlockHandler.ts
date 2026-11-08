import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';

export class CodeBlockHandler implements MarkdownLineHandler {
  readonly priority = 1;
  readonly name = 'CodeBlockHandler';

  private inCode = false;
  private language = '';
  private buffer: string[] = [];

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    if (this.inCode) return true;
    return trimmed.startsWith('```');
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();

    if (this.inCode) {
      if (trimmed.startsWith('```')) {
        this.inCode = false;
        context.emitTag({
          name: 'codeBlock',
          isStart: false,
          text: this.buffer.join('\n'),
          attributes: { language: this.language }
        });
        this.buffer = [];
        return true;
      }
      this.buffer.push(line);
      return true;
    }

    if (trimmed.startsWith('```')) {
      context.closeImplicitBlocks();
      this.language = trimmed.slice(3).trim();
      this.inCode = true;
      this.buffer = [];

      context.emitTag({
        name: 'codeBlock',
        isStart: true,
        attributes: { language: this.language }
      });
      return true;
    }

    return false;
  }

  finalize(context: MarkdownParserContext): void {
    if (this.inCode) {
      this.handle('```', context);
    }
  }

  reset(): void {
    this.inCode = false;
    this.language = '';
    this.buffer = [];
  }
}
