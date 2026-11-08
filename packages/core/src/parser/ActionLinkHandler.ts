import { MarkdownLineHandler, MarkdownParserContext } from './MarkdownLineHandler.js';
import { MarkdownAction, MarkdownActionHelper } from '../entity/MarkdownAction.js';
import { nextDeterministicId } from '../utility/DeterministicId.js';

export class ActionLinkHandler implements MarkdownLineHandler {
  readonly priority = 18;
  readonly name = 'ActionLinkHandler';

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    // Rule 1: Standalone lines only!
    // Line must contain at least one [Label](url) link and consists ONLY of links, ..., =, and whitespace
    if (!trimmed.includes('[') || !trimmed.includes('](')) return false;

    // Check if whole line matches action link pattern with optional ... or =
    const nonActionContent = trimmed
      .replace(/\[(?:[^\]]*)\]\((?:[^()]+|\([^()]*\))*\)(?:\{[^}]*\})?/g, '')
      .replace(/\.\.\./g, '')
      .replace(/=/g, '')
      .trim();

    return nonActionContent.length === 0;
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    if (!this.canHandle(line, context)) return false;

    context.closeImplicitBlocks();

    // Tokenize the line into elements: action buttons, spacers (...), and equal operators (=)
    const elements: Array<
      | { type: 'action'; action: MarkdownAction }
      | { type: 'spacer' }
      | { type: 'equal' }
    > = [];

    const regex = /(\[[^\]]*\]\((?:[^()]+|\([^()]*\))*\)(?:\{[^}]*\})?)|\.\.\.|=/g;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(trimmed)) !== null) {
      const token = match[0];
      if (token === '...') {
        elements.push({ type: 'spacer' });
      } else if (token === '=') {
        elements.push({ type: 'equal' });
      } else {
        const linkMatch = token.match(/^\[(.*?)\]\(((?:[^()]+|\([^()]*\))*)\)(?:\{(.*?)\})?$/);
        if (linkMatch) {
          const label = linkMatch[1];
          const url = linkMatch[2];
          const attrStr = linkMatch[3] || '';

          const trigger = MarkdownActionHelper.parseTrigger(url);
          const { style, icon, attributes } = MarkdownActionHelper.parseStyleAttributes(attrStr);

          const meaningfulId = attributes.id ||
            (trigger.payload && trigger.payload !== 'none' && !trigger.payload.includes(' ') && !trigger.payload.includes('=') && !trigger.payload.includes('{')
              ? trigger.payload.replace(/[^\w-]/g, '_')
              : undefined) ||
            (label ? label.trim().toLowerCase().replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '') : undefined) ||
            nextDeterministicId('action');

          elements.push({
            type: 'action',
            action: {
              id: meaningfulId,
              label,
              trigger,
              style,
              icon,
              attributes
            }
          });
        }
      }
    }

    if (elements.length === 0) return false;

    // If single action with no spacers or equals, emit single action
    if (elements.length === 1 && elements[0].type === 'action') {
      const act = elements[0].action;
      context.emitTag({
        name: 'action',
        isStart: true,
        action: act,
        text: act.label,
        attributes: { id: act.id, style: act.style }
      });
      context.emitTag({
        name: 'action',
        isStart: false,
        action: act,
        text: act.label,
        attributes: { id: act.id, style: act.style }
      });
      return true;
    }

    // Single-line action row (contains spacers, multiple actions, or equal split)
    const hasEqual = elements.some(e => e.type === 'equal');

    context.emitTag({
      name: 'actionRow',
      isStart: true,
      attributes: { isEqualSplit: hasEqual }
    });

    for (const elem of elements) {
      if (elem.type === 'spacer') {
        context.emitTag({
          name: 'actionSpacer',
          isStart: true
        });
        context.emitTag({
          name: 'actionSpacer',
          isStart: false
        });
      } else if (elem.type === 'action') {
        const act = elem.action;
        context.emitTag({
          name: 'action',
          isStart: true,
          action: act,
          text: act.label,
          attributes: { id: act.id, style: act.style, equalGrow: hasEqual }
        });
        context.emitTag({
          name: 'action',
          isStart: false,
          action: act,
          text: act.label,
          attributes: { id: act.id, style: act.style, equalGrow: hasEqual }
        });
      }
      // '=' is consumed to set equalGrow flag
    }

    context.emitTag({
      name: 'actionRow',
      isStart: false,
      attributes: { isEqualSplit: hasEqual }
    });

    return true;
  }
}
