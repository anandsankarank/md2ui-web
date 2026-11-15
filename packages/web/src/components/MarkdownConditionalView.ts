import { ParsedBlock, evaluateRuleExpr, MarkdownRuleExprParser, TemplateInterpolator, resolveVariablePath } from '@a-mdui/core';

export class MarkdownConditionalView {
  private static activeTimers = new Map<string, any>();

  static clearTimers(): void {
    for (const timer of this.activeTimers.values()) {
      clearTimeout(timer);
    }
    this.activeTimers.clear();
  }

  static render(
    block: ParsedBlock,
    state: Record<string, unknown>,
    renderChildren: () => HTMLElement[],
    renderElseChildren?: () => HTMLElement[],
    renderCaseChildren?: (blocks: ParsedBlock[]) => HTMLElement[],
    onStateChange?: (key: string, value: unknown) => void
  ): HTMLElement {
    const container = document.createElement('div');
    container.className = 'mdui-conditional-block';

    const isSwitch = block.isSwitch || Boolean(block.switchCases && block.switchCases.length > 0);

    // Multi-State Switch Rendering
    if (isSwitch) {
      container.classList.add('mdui-switch-block');
      const switchVar = block.switchVariable || block.attributes?.switchVariable || block.attributes?.condition || block.condition || '';
      container.setAttribute('data-switch-variable', switchVar);

      const timerKey = `${block.id}_${switchVar}`;
      if (this.activeTimers.has(timerKey)) {
        clearTimeout(this.activeTimers.get(timerKey));
        this.activeTimers.delete(timerKey);
      }

      const rawVal = resolveVariablePath(state, switchVar) ?? state[switchVar];
      const curVal = rawVal !== undefined && rawVal !== null
        ? String(rawVal).trim().toLowerCase()
        : (block.switchCases?.[0]?.value?.trim().toLowerCase() ?? '');

      const matchedCase = block.switchCases?.find(c => c.value.trim().toLowerCase() === curVal);

      if (matchedCase) {
        container.setAttribute('data-switch-state', matchedCase.value);

        if (matchedCase.announce) {
          const announcedText = TemplateInterpolator.interpolate(matchedCase.announce, state);
          this.dispatchAnnouncement(container, announcedText);
        }

        const caseBlocks = renderCaseChildren ? renderCaseChildren(matchedCase.children) : [];
        for (const child of caseBlocks) {
          container.appendChild(child);
        }

        // Schedule timed state transition if `after: <delay> -> <nextState>` is declared
        if (matchedCase.after && onStateChange) {
          const afterMatch = matchedCase.after.match(/^([\d.]+)\s*(s|ms)\s*->\s*([\w.]+)$/i);
          if (afterMatch) {
            const delay = afterMatch[2].toLowerCase() === 's'
              ? parseFloat(afterMatch[1]) * 1000
              : parseFloat(afterMatch[1]);
            const nextState = afterMatch[3];
            const timerKey = `${block.id}_${switchVar}`;

            if (this.activeTimers.has(timerKey)) {
              clearTimeout(this.activeTimers.get(timerKey));
            }

            const timer = setTimeout(() => {
              this.activeTimers.delete(timerKey);
              onStateChange(switchVar, nextState);
            }, delay);

            this.activeTimers.set(timerKey, timer);
          }
        }
      } else if (block.defaultChildren && block.defaultChildren.length > 0) {
        container.setAttribute('data-switch-state', 'default');
        const defBlocks = renderCaseChildren ? renderCaseChildren(block.defaultChildren) : [];
        for (const child of defBlocks) {
          container.appendChild(child);
        }
      } else {
        container.style.display = 'none';
      }

      return container;
    }

    // Standard If / Else Rendering
    const rawCondStr = block.attributes?.condition || block.condition || '';
    let isVisible = true;

    if (rawCondStr) {
      try {
        const condStr = TemplateInterpolator.interpolate(rawCondStr, state);
        const expr = MarkdownRuleExprParser.parse(condStr);
        isVisible = evaluateRuleExpr(expr, state);
      } catch {
        isVisible = true;
      }
    }

    if (isVisible) {
      if (block.announce) {
        const announcedText = TemplateInterpolator.interpolate(block.announce, state);
        this.dispatchAnnouncement(container, announcedText);
      }
      const children = renderChildren();
      for (const child of children) {
        container.appendChild(child);
      }
    } else if (renderElseChildren && block.elseChildren && block.elseChildren.length > 0) {
      const elseChildren = renderElseChildren();
      for (const child of elseChildren) {
        container.appendChild(child);
      }
    } else {
      container.style.display = 'none';
    }

    return container;
  }

  private static dispatchAnnouncement(container: HTMLElement, text: string): void {
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'true');
    container.setAttribute('data-announced', text);

    if (typeof document !== 'undefined') {
      let srEl = document.getElementById('amdui-live-announcer');
      if (!srEl) {
        srEl = document.createElement('div');
        srEl.id = 'amdui-live-announcer';
        srEl.setAttribute('style', 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;');
        srEl.setAttribute('aria-live', 'polite');
        srEl.setAttribute('aria-atomic', 'true');
        document.body.appendChild(srEl);
      }
      setTimeout(() => {
        if (srEl) srEl.textContent = text;
      }, 10);
    }
  }
}
