import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';

interface ConditionalFrame {
  condition: string;
  isSwitch: boolean;
  inElse: boolean;
}

export class ConditionalHandler implements MarkdownLineHandler {
  readonly priority = 7;
  readonly name = 'ConditionalHandler';

  private conditionalStack: ConditionalFrame[] = [];

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    if (trimmed.startsWith('|||')) return true;
    if (this.conditionalStack.length > 0) {
      const top = this.conditionalStack[this.conditionalStack.length - 1];
      if (trimmed === 'else:' || trimmed === 'else') return true;
      if (top.isSwitch) {
        if (/^case\b/i.test(trimmed)) return true;
        if (/^default:?$/i.test(trimmed)) return true;
        if (/^after:\s*/i.test(trimmed)) return true;
        if (/^announce:\s*/i.test(trimmed)) return true;
      }
    }
    return false;
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();

    // 1. Bare closing |||
    if (trimmed === '|||') {
      if (this.conditionalStack.length > 0) {
        context.closeImplicitBlocks();
        const top = this.conditionalStack.pop()!;
        context.emitTag({
          name: 'conditional',
          isStart: false,
          attributes: { condition: top.condition, isSwitch: top.isSwitch, switchVariable: top.isSwitch ? top.condition : undefined }
        });
        return true;
      }
      return false;
    }

    // 2. Opening ||| <condition>
    if (trimmed.startsWith('|||')) {
      context.closeImplicitBlocks();
      const content = trimmed.slice(3).trim();
      const isSwitch = content.startsWith('switch ') || content.startsWith('switch:');
      const condition = isSwitch ? content.replace(/^switch:?\s*/, '').trim() : content;

      this.conditionalStack.push({
        condition,
        isSwitch,
        inElse: false
      });

      context.emitTag({
        name: 'conditional',
        isStart: true,
        attributes: { condition, isSwitch, switchVariable: isSwitch ? condition : undefined }
      });
      return true;
    }

    // 3. Conditional branches inside an open frame
    if (this.conditionalStack.length > 0) {
      const top = this.conditionalStack[this.conditionalStack.length - 1];

      // Switch: case <value>: or case <value> [attributes]:
      if (top.isSwitch && /^case\b/i.test(trimmed)) {
        context.closeImplicitBlocks();
        const caseMatch = trimmed.match(/^case\s+([^:\[]+)(?:\[(.*?)\])?(?::)?$/i);
        let caseVal = caseMatch ? caseMatch[1].trim().replace(/^['"]|['"]$/g, '') : trimmed.slice(4).trim().replace(/:$/, '');
        let afterAttr: string | undefined;
        let announceAttr: string | undefined;

        if (caseMatch && caseMatch[2]) {
          const attrStr = caseMatch[2];
          const afterM = attrStr.match(/after:\s*([^\],]+)/);
          if (afterM) afterAttr = afterM[1].trim();
          const annM = attrStr.match(/announce:\s*["']?([^"'\],]+)["']?/);
          if (annM) announceAttr = annM[1].trim();
        }

        context.emitTag({
          name: 'conditional',
          isStart: true,
          attributes: {
            isBranch: true,
            branch: 'case',
            value: caseVal,
            after: afterAttr,
            announce: announceAttr
          }
        });
        return true;
      }

      // Switch: after: <delay> -> <nextState>
      if (top.isSwitch && /^after:\s*/i.test(trimmed)) {
        const afterVal = trimmed.replace(/^after:\s*/i, '').trim();
        context.emitTag({
          name: 'conditional',
          isStart: true,
          attributes: {
            isBranchAttr: true,
            after: afterVal
          }
        });
        return true;
      }

      // Switch: announce: "..."
      if (top.isSwitch && /^announce:\s*/i.test(trimmed)) {
        const rawAnnounce = trimmed.replace(/^announce:\s*/i, '').trim();
        const announceVal = rawAnnounce.replace(/^['"]|['"]$/g, '');
        context.emitTag({
          name: 'conditional',
          isStart: true,
          attributes: {
            isBranchAttr: true,
            announce: announceVal
          }
        });
        return true;
      }

      // Switch: default:
      if (top.isSwitch && /^default:?$/i.test(trimmed)) {
        context.closeImplicitBlocks();
        context.emitTag({
          name: 'conditional',
          isStart: true,
          attributes: {
            isBranch: true,
            branch: 'default'
          }
        });
        return true;
      }

      // If/Else: else:
      if (!top.isSwitch && (trimmed === 'else:' || trimmed === 'else')) {
        if (!top.inElse) {
          context.closeImplicitBlocks();
          top.inElse = true;
          context.emitTag({
            name: 'conditional',
            isStart: true,
            attributes: { isBranch: true, branch: 'else' }
          });
          return true;
        }
      }
    }

    return false;
  }

  reset(): void {
    this.conditionalStack = [];
  }
}

