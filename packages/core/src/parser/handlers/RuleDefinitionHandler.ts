import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';

export class RuleDefinitionHandler implements MarkdownLineHandler {
  readonly priority = 4;
  readonly name = 'RuleDefinitionHandler';

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    return line.trim().startsWith('///');
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim().slice(3).trim();
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx !== -1) {
      const field = trimmed.slice(0, colonIdx).trim();
      const rule = trimmed.slice(colonIdx + 1).trim();

      // Store in rule definitions registry via context variable
      const existing = (context.getVariable('__rules__') as Record<string, string[]>) || {};
      if (!existing[field]) existing[field] = [];
      existing[field].push(rule);
      context.setVariable('__rules__', existing);
      return true;
    }
    return false;
  }
}
