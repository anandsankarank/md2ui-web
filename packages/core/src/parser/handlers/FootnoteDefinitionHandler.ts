import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';

export class FootnoteDefinitionHandler implements MarkdownLineHandler {
  readonly priority = 15;
  readonly name = 'FootnoteDefinitionHandler';

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    return /^\[\^([a-zA-Z0-9_\-]+)\]:\s+/.test(line.trim());
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    const match = trimmed.match(/^\[\^([a-zA-Z0-9_\-]+)\]:\s+(.*)$/);
    if (match) {
      const id = match[1];
      const text = match[2];

      context.emitTag({
        name: 'footnote',
        isStart: true,
        text,
        attributes: { id }
      });
      context.emitTag({
        name: 'footnote',
        isStart: false,
        text,
        attributes: { id }
      });
      return true;
    }
    return false;
  }
}
