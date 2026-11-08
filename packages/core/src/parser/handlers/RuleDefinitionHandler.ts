import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';

export class RuleDefinitionHandler implements MarkdownLineHandler {
  readonly priority = 4;
  readonly name = 'RuleDefinitionHandler';

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    return line.trim().startsWith('///');
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim().slice(3).trim();
    if (!trimmed) return false;

    const arrowIdx = trimmed.indexOf('->');
    const colonIdx = trimmed.indexOf(':');

    let field = '';
    let rule = '';

    if (colonIdx !== -1 && (arrowIdx === -1 || colonIdx < arrowIdx)) {
      field = trimmed.slice(0, colonIdx).trim();
      rule = trimmed.slice(colonIdx + 1).trim();
    } else if (arrowIdx !== -1) {
      const exprPart = trimmed.slice(0, arrowIdx).trim();
      const fnMatch = exprPart.match(/^!?\s*(?:empty|length|matches)\s*\(\s*([a-zA-Z0-9_.\-]+)\s*[),]/);
      const idMatch = exprPart.match(/^([a-zA-Z_][a-zA-Z0-9_.\-]*)/);
      field = (fnMatch?.[1] || idMatch?.[1] || '__doc__').trim();
      rule = trimmed;
    } else {
      return false;
    }

    if (field && rule) {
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
