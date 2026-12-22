import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';

interface ConditionalFrame {
  condition: string;
  isSwitch: boolean;
  inElse: boolean;
  expectingCaseHeader: boolean;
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
      if (!top.isSwitch && /^announce:\s*/i.test(trimmed)) return true;
      if (top.isSwitch) {
        if (/^case\b/i.test(trimmed)) return true;
        if (/^default:?$/i.test(trimmed)) return true;
        if (/^after:\s*/i.test(trimmed)) return true;
        if (/^announce:\s*/i.test(trimmed)) return true;
        if (/^transition:\s*/i.test(trimmed)) return true;
        if (trimmed === '---' && top.expectingCaseHeader) return true;
        if (/^\[(?:after:\s*)?[\d.]+\s*(?:s|ms)\s*->\s*[\w.]+\]$/i.test(trimmed)) return true;
        // Once any non-header body line appears inside a switch case, stop treating `---`
        // as a case frontmatter separator so nested cards, actions, and dividers keep their `---`.
        if (trimmed.length > 0) {
          top.expectingCaseHeader = false;
        }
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

    // 2. Opening ||| <condition> (unless it is `||| case ...`, `||| default`, or `||| else` inside an open conditional)
    if (trimmed.startsWith('|||')) {
      let content = trimmed.slice(3).trim();
      const isBranchLine =
        this.conditionalStack.length > 0 &&
        (/^(?:case\b|default:?$|else:?$)/i.test(content));

      if (!isBranchLine) {
        context.closeImplicitBlocks();
        if (/^(?:else\s+if|elif)\s+/i.test(content)) {
          content = content.replace(/^(?:else\s+if|elif)\s+/i, '').trim();
          if (this.conditionalStack.length > 0 && !this.conditionalStack[this.conditionalStack.length - 1].isSwitch) {
            const prev = this.conditionalStack.pop()!;
            context.emitTag({
              name: 'conditional',
              isStart: false,
              attributes: { condition: prev.condition, isSwitch: false }
            });
          }
        } else if (
          this.conditionalStack.length > 0 &&
          !this.conditionalStack[this.conditionalStack.length - 1].isSwitch &&
          !this.conditionalStack[this.conditionalStack.length - 1].inElse &&
          this.isSameVariableEqualityChain(this.conditionalStack[this.conditionalStack.length - 1].condition, content)
        ) {
          const prev = this.conditionalStack.pop()!;
          context.emitTag({
            name: 'conditional',
            isStart: false,
            attributes: { condition: prev.condition, isSwitch: false }
          });
        }

        const isSwitch = content.startsWith('switch ') || content.startsWith('switch:');
        let condition = isSwitch ? content.replace(/^switch:?\s*/, '').trim() : content;
        let inlineAnnounce: string | undefined;

        if (!isSwitch) {
          const bracketMatch = condition.match(/\[announce:\s*(?:"([^"]*)"|'([^']*)'|([^,\]]+))\]/i);
          if (bracketMatch) {
            inlineAnnounce = (bracketMatch[1] ?? bracketMatch[2] ?? bracketMatch[3] ?? '').trim();
            condition = condition.replace(/\[announce:\s*(?:"[^"]*"|'[^']*'|[^,\]]+)\]/i, '').trim();
          }
        }

        this.conditionalStack.push({
          condition,
          isSwitch,
          inElse: false,
          expectingCaseHeader: isSwitch
        });

        context.emitTag({
          name: 'conditional',
          isStart: true,
          attributes: { condition, isSwitch, switchVariable: isSwitch ? condition : undefined, announce: inlineAnnounce }
        });
        return true;
      }
    }

    // 3. Conditional branches inside an open frame
    if (this.conditionalStack.length > 0) {
      const top = this.conditionalStack[this.conditionalStack.length - 1];
      const branchTrimmed = trimmed.startsWith('|||') ? trimmed.slice(3).trim() : trimmed;

      // Binary condition: announce: "..."
      if (!top.isSwitch && /^announce:\s*/i.test(branchTrimmed)) {
        const rawAnnounce = branchTrimmed.replace(/^announce:\s*/i, '').trim();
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

      // Switch: ignore/consume `---` separator lines only immediately after case frontmatter
      if (top.isSwitch && branchTrimmed === '---' && top.expectingCaseHeader) {
        top.expectingCaseHeader = false;
        return true;
      }

      // Switch: ignore/consume `transition:` frontmatter line
      if (top.isSwitch && /^transition:\s*/i.test(branchTrimmed)) {
        return true;
      }

      // Switch: standalone bracket shorthand `[2s -> ready]` or `[after: 2s -> ready]`
      if (top.isSwitch) {
        const bracketAfterMatch = branchTrimmed.match(/^\[(?:after:\s*)?([\d.]+\s*(?:s|ms)\s*->\s*[\w.]+)\]$/i);
        if (bracketAfterMatch) {
          context.emitTag({
            name: 'conditional',
            isStart: true,
            attributes: {
              isBranchAttr: true,
              after: bracketAfterMatch[1].trim()
            }
          });
          return true;
        }
      }

      // Switch: case <value>: or case: <value> or case <value> [attributes]:
      if (top.isSwitch && /^case\b/i.test(branchTrimmed)) {
        context.closeImplicitBlocks();
        top.expectingCaseHeader = true;
        const caseMatch = branchTrimmed.match(/^case:?\s+([^:\[]+)(?:\[(.*?)\])?(?::)?$/i);
        let caseVal = caseMatch ? caseMatch[1].trim().replace(/^['"]|['"]$/g, '') : branchTrimmed.replace(/^case:?\s*/i, '').trim().replace(/:$/, '');
        let afterAttr: string | undefined;
        let announceAttr: string | undefined;

        if (caseMatch && caseMatch[2]) {
          const attrStr = caseMatch[2];
          const afterM = attrStr.match(/after:\s*([^\],]+)/i) || attrStr.match(/([\d.]+\s*(?:s|ms)\s*->\s*[\w.]+)/i);
          if (afterM) afterAttr = afterM[1].trim();
          const annM = attrStr.match(/announce:\s*(?:"([^"]*)"|'([^']*)'|([^,\]]+))/i);
          if (annM) announceAttr = (annM[1] ?? annM[2] ?? annM[3] ?? '').trim();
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
      if (top.isSwitch && /^after:\s*/i.test(branchTrimmed)) {
        const afterVal = branchTrimmed.replace(/^after:\s*/i, '').trim();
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
      if (top.isSwitch && /^announce:\s*/i.test(branchTrimmed)) {
        const rawAnnounce = branchTrimmed.replace(/^announce:\s*/i, '').trim();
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
      if (top.isSwitch && /^default:?$/i.test(branchTrimmed)) {
        context.closeImplicitBlocks();
        top.expectingCaseHeader = true;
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
      if (!top.isSwitch && (branchTrimmed === 'else:' || branchTrimmed === 'else')) {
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

  finalize(context: MarkdownParserContext): void {
    while (this.conditionalStack.length > 0) {
      this.handle('|||', context);
    }
  }

  reset(): void {
    this.conditionalStack = [];
  }

  private isSameVariableEqualityChain(prevExpr: string, nextExpr: string): boolean {
    if (prevExpr.includes('{{') || nextExpr.includes('{{')) return false;
    const v1 = this.extractEqualityVariable(prevExpr);
    const v2 = this.extractEqualityVariable(nextExpr);
    return !!v1 && v1 === v2;
  }

  private extractEqualityVariable(expr: string): string | null {
    const eqIdx = expr.indexOf('==');
    if (eqIdx < 0) return null;
    let lhs = expr.slice(0, eqIdx).trim();
    if (lhs.startsWith('@')) lhs = lhs.slice(1).trim();
    if (!lhs || !/^[\w.]+$/.test(lhs)) return null;
    return lhs;
  }
}

