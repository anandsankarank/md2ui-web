import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';

export class EmptyLineHandler implements MarkdownLineHandler {
  readonly priority = 10;
  readonly name = 'EmptyLineHandler';

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    return line.trim().length === 0;
  }

  handle(_line: string, context: MarkdownParserContext): boolean {
    context.closeImplicitBlocks();
    return true;
  }
}
