import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';
import { MarkdownGroup, MarkdownGroupHelper } from '../../entity/MarkdownGroup.js';
import { nextDeterministicId } from '../../utility/DeterministicId.js';

export class GroupHandler implements MarkdownLineHandler {
  readonly priority = 12;
  readonly name = 'GroupHandler';

  private groupStack: {
    group: MarkdownGroup;
    inHeader: boolean;
    headerLines: string[];
    bodyLines: string[];
  }[] = [];

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    if (this.groupStack.length > 0) return true;
    return trimmed.startsWith(':::');
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();

    // Check for closing ::: of the current top group
    if (trimmed === ':::') {
      if (this.groupStack.length > 0) {
        context.closeImplicitBlocks();
        const top = this.groupStack.pop()!;
        const headerAttrs = this.parseHeaderAttributes(top.headerLines);
        if (headerAttrs.style) {
          if (!top.group.id || top.group.id.startsWith('group_') || top.group.id.startsWith('group-')) {
            top.group.id = top.group.style;
          }
          top.group.style = headerAttrs.style;
          top.group.compoundStyles = headerAttrs.style.split(/[+,]/).map(s => s.trim()).filter(Boolean);
        }
        if (headerAttrs.id) {
          top.group.id = headerAttrs.id;
        }
        top.group.attributes = { ...top.group.attributes, ...headerAttrs };

        context.emitTag({
          name: 'group',
          isStart: false,
          group: top.group,
          text: top.bodyLines.join('\n'),
          attributes: {
            id: top.group.id,
            style: top.group.style,
            compoundStyles: top.group.compoundStyles,
            ...top.group.attributes
          }
        });
      }
      return true;
    }

    // Check for opening :::
    if (trimmed.startsWith(':::')) {
      context.closeImplicitBlocks();
      const parsed = MarkdownGroupHelper.parseFence(trimmed);

      // Handle single-line shortcut with pipe delimiter: e.g. ::: neutralCard ### $120k | **MRR**
      if (parsed.singleLineContent) {
        const cells = MarkdownGroupHelper.splitSingleLineCells(parsed.singleLineContent).map(c => c.trim()).filter(Boolean);
        // First cell has archetype
        const firstCell = cells[0];
        const firstParts = firstCell.split(/\s+/);
        const style = firstParts[0];
        cells[0] = firstParts.slice(1).join(' ');

        const singleGroup: MarkdownGroup = {
          id: nextDeterministicId('group'),
          style,
          compoundStyles: style.split(/[+,]/).map(s => s.trim()).filter(Boolean),
          attributes: {},
          isSingleLine: true,
          singleLineCells: cells
        };

        context.emitTag({
          name: 'group',
          isStart: true,
          group: singleGroup,
          attributes: { id: singleGroup.id, style: singleGroup.style, ...(singleGroup.condition ? { condition: singleGroup.condition } : {}), isSingleLine: true }
        });
        context.emitTag({
          name: 'group',
          isStart: false,
          group: singleGroup,
          text: cells.join(' | '),
          attributes: { id: singleGroup.id, style: singleGroup.style, ...(singleGroup.condition ? { condition: singleGroup.condition } : {}), isSingleLine: true }
        });
        return true;
      }

      // Normal multi-line container
      const group: MarkdownGroup = {
        id: parsed.id,
        style: parsed.style,
        compoundStyles: parsed.compoundStyles,
        condition: parsed.condition,
        isCustomStyle: parsed.isCustomStyle,
        attributes: parsed.attributes
      };

      this.groupStack.push({
        group,
        inHeader: true,
        headerLines: [],
        bodyLines: []
      });

      context.emitTag({
        name: 'group',
        isStart: true,
        group,
        attributes: { id: group.id, style: group.style, compoundStyles: group.compoundStyles, ...(group.condition ? { condition: group.condition } : {}), ...group.attributes }
      });
      return true;
    }

    // Inside a group
    if (this.groupStack.length > 0) {
      const current = this.groupStack[this.groupStack.length - 1];

      if (current.inHeader) {
        if (trimmed === '---') {
          current.inHeader = false;
          return true;
        }

        // Check if line is a valid metadata attribute: identifier: value (e.g. title: Foo, bg-image: url)
        // Must NOT start with block markers like [, !, #, ?, `, >, -, |, ^
        const isAttribute = /^[a-zA-Z0-9_\-]+\s*:\s*.+$/.test(trimmed) &&
          !trimmed.startsWith('[') &&
          !trimmed.startsWith('!') &&
          !trimmed.startsWith('?') &&
          !trimmed.startsWith('#') &&
          !trimmed.startsWith('`') &&
          !trimmed.startsWith('>') &&
          !trimmed.startsWith('|') &&
          !trimmed.startsWith('-');

        if (isAttribute) {
          current.headerLines.push(line);
          return true;
        } else {
          // Content line ends the header
          current.inHeader = false;
          return false;
        }
      }

      // Inside body of group: let other priority handlers (cards, buttons, paragraphs)
      // parse child elements! So return false here to allow inner lines to be handled by inner handlers.
      return false;
    }

    return false;
  }

  private parseHeaderAttributes(lines: string[]): Record<string, string> {
    const attrs: Record<string, string> = {};
    for (const line of lines) {
      const idx = line.indexOf(':');
      if (idx !== -1) {
        const k = line.slice(0, idx).trim();
        const v = line.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
        attrs[k] = v;
      }
    }
    return attrs;
  }

  finalize(context: MarkdownParserContext): void {
    while (this.groupStack.length > 0) {
      this.handle(':::', context);
    }
  }

  reset(): void {
    this.groupStack = [];
  }
}
