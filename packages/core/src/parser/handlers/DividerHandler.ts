import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';

export class DividerHandler implements MarkdownLineHandler {
  readonly priority = 19;
  readonly name = 'DividerHandler';

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    return (
      /^---+$/.test(trimmed) ||
      /^\*\*\*+$/.test(trimmed) ||
      /^___+$/.test(trimmed) ||
      /^===+$/.test(trimmed)
    );
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    context.closeImplicitBlocks();
    const trimmed = line.trim();
    const isBleed = /^===+$/.test(trimmed);

    context.emitTag({
      name: 'divider',
      isStart: true,
      attributes: { bleed: isBleed }
    });
    context.emitTag({
      name: 'divider',
      isStart: false,
      attributes: { bleed: isBleed }
    });
    return true;
  }
}
