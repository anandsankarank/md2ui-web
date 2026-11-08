import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';

export class LoopHandler implements MarkdownLineHandler {
  readonly priority = 2;
  readonly name = 'LoopHandler';

  private loopStack: { dataset: string; alias: string }[] = [];

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    return trimmed.startsWith('~~~');
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();

    if (trimmed === '~~~') {
      if (this.loopStack.length > 0) {
        context.closeImplicitBlocks();
        const top = this.loopStack.pop()!;
        context.emitTag({
          name: 'loop',
          isStart: false,
          attributes: { dataset: top.dataset, alias: top.alias }
        });
        return true;
      }
      return false;
    }

    if (trimmed.startsWith('~~~')) {
      context.closeImplicitBlocks();
      const match = trimmed.match(/^~~~\s+([\w.]+)\s+as\s+([\w.]+)/i);
      let dataset = '';
      let alias = 'item';
      if (match) {
        dataset = match[1];
        alias = match[2];
      } else {
        dataset = trimmed.slice(3).trim();
        alias = 'item';
      }

      this.loopStack.push({ dataset, alias });

      context.emitTag({
        name: 'loop',
        isStart: true,
        attributes: { dataset, alias }
      });
      return true;
    }

    return false;
  }

  finalize(context: MarkdownParserContext): void {
    while (this.loopStack.length > 0) {
      this.handle('~~~', context);
    }
  }

  reset(): void {
    this.loopStack = [];
  }
}
