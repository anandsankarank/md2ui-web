import {
  MarkdownAction,
  ParsedBlock,
  MarkdownRuleExprParser,
  evaluateRuleExpr,
  resolveVariablePath,
  TemplateInterpolator,
  ExpressionEvaluator
} from '@a-mdui/core';
import { MarkdownInlineView } from './MarkdownInlineView.js';

export interface ActionDispatchHandler {
  onAction: (action: MarkdownAction) => void;
  onSetState?: (key: string, value: unknown) => void;
  validateForm?: (scopedFields?: string[]) => { valid: boolean; errors: Record<string, string> };
  state?: Record<string, unknown>;
}

export class MarkdownActionView {
  static renderButton(
    action: MarkdownAction,
    handlers: ActionDispatchHandler,
    equalGrow = false,
    customClass?: string
  ): HTMLElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = action.id;

    const rawStyle = action.style || 'secondary';
    const isCustom = rawStyle.includes(':');
    const isCell = ['cell', 'chevron', 'tableview', 'tableviewcell'].includes(rawStyle) || action.attributes?.chevron !== undefined || action.attributes?.cell !== undefined;

    let styleClass = `mdui-action-btn-${rawStyle}`;
    if (isCustom) {
      styleClass = `mdui-action-btn-custom mdui-style-${rawStyle.replace(':', '-')}`;
    } else if (isCell) {
      styleClass = 'mdui-action-btn-cell';
    }

    const isStepper = ['−', '+', '-'].includes(action.label.trim());
    if (isStepper) {
      styleClass += ' mdui-action-btn-stepper';
    }

    btn.className = `mdui-action-btn ${styleClass} ${customClass || ''}`.trim();

    if (equalGrow) {
      btn.style.flex = '1 1 0';
    }

    // Processing loading spinner
    if (rawStyle === 'processing') {
      const spinnerSpan = document.createElement('span');
      spinnerSpan.className = 'mdui-action-spinner';
      btn.appendChild(spinnerSpan);
    }

    if (action.icon) {
      const iconSpan = document.createElement('span');
      iconSpan.className = 'mdui-action-icon';
      iconSpan.textContent = action.icon;
      btn.appendChild(iconSpan);
    }

    const state = handlers.state || {};
    let titleText = action.label;
    let subtitleText = action.attributes?.subtitle || action.attributes?.detail;

    if (isCell && !subtitleText && (titleText.includes(' — ') || titleText.includes(' -- '))) {
      const parts = titleText.split(/ — | -- /);
      titleText = parts[0].trim();
      subtitleText = parts.slice(1).join(' — ').trim();
    }

    const labelSpan = document.createElement('span');
    labelSpan.className = 'mdui-action-label';

    if (subtitleText) {
      const titleSpan = document.createElement('span');
      titleSpan.className = 'mdui-action-title';
      titleSpan.appendChild(MarkdownInlineView.renderMarkdownText(titleText, state));
      labelSpan.appendChild(titleSpan);

      const subSpan = document.createElement('span');
      subSpan.className = 'mdui-action-subtitle';
      subSpan.appendChild(MarkdownInlineView.renderMarkdownText(subtitleText, state));
      labelSpan.appendChild(subSpan);
    } else {
      labelSpan.appendChild(MarkdownInlineView.renderMarkdownText(titleText, state));
    }

    btn.appendChild(labelSpan);

    // Trailing disclosure chevron for cell / chevron styles
    if (isCell) {
      const chevronSpan = document.createElement('span');
      chevronSpan.className = 'mdui-action-chevron';
      chevronSpan.innerHTML = '&#x203A;';
      btn.appendChild(chevronSpan);
    }

    let isDisabled = Boolean(action.disabled);
    const disabledAttr = action.attributes?.disabled;
    if (disabledAttr) {
      if (disabledAttr === 'true') {
        isDisabled = true;
      } else if (disabledAttr.startsWith('empty(') && disabledAttr.endsWith(')')) {
        const field = disabledAttr.slice(6, -1).trim();
        const v = resolveVariablePath(state, field);
        isDisabled = !v || v === '';
      } else {
        try {
          const expr = MarkdownRuleExprParser.parse(disabledAttr);
          isDisabled = evaluateRuleExpr(expr, state);
        } catch {
          // ignore
        }
      }
    }

    if (isDisabled) {
      btn.disabled = true;
      btn.setAttribute('data-disabled', 'true');
    }

    btn.addEventListener('click', (e) => {
      e.stopPropagation();

      const announcement = action.attributes?.announce;
      if (announcement && typeof document !== 'undefined') {
        const text = TemplateInterpolator.interpolate(announcement, handlers.state || {});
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

      // Check confirm dialog attribute
      if (action.attributes?.confirm) {
        if (!window.confirm(action.attributes.confirm)) {
          return;
        }
      }

      // Interpolate trigger payloads/assignments against current (possibly loop-scoped) state
      const resolveSingleTrigger = (tr: MarkdownAction['trigger']): MarkdownAction['trigger'] => {
        if (!handlers.state) return tr;
        const interpolateVal = (val: string): string =>
          val.includes('{{') ? TemplateInterpolator.interpolate(val, handlers.state!) : val;

        const nextPayload = tr.payload ? interpolateVal(tr.payload) : tr.payload;
        let nextAssignments = tr.assignments;
        if (tr.assignments) {
          nextAssignments = {};
          for (const [k, v] of Object.entries(tr.assignments)) {
            const resolvedKey = interpolateVal(k);
            nextAssignments[resolvedKey] = typeof v === 'string' ? interpolateVal(v) : v;
          }
        }
        return {
          ...tr,
          payload: nextPayload,
          ...(nextAssignments ? { assignments: nextAssignments } : {})
        };
      };

      const resolvedTrigger: MarkdownAction['trigger'] = action.trigger.triggers && action.trigger.triggers.length > 0
        ? {
            ...resolveSingleTrigger(action.trigger),
            triggers: action.trigger.triggers.map(resolveSingleTrigger)
          }
        : resolveSingleTrigger(action.trigger);

      const resolvedAction: MarkdownAction = {
        ...action,
        trigger: resolvedTrigger
      };

      handlers.onAction(resolvedAction);
    });

    return btn;
  }

  static renderRow(
    block: ParsedBlock,
    handlers: ActionDispatchHandler,
    renderChild: (child: ParsedBlock) => HTMLElement
  ): HTMLElement {
    const row = document.createElement('div');
    row.className = 'mdui-action-row';

    if (block.attributes?.isEqualSplit) {
      row.setAttribute('data-equal-split', 'true');
    }

    if (block.children) {
      for (const child of block.children) {
        if (child.kind === 'actionSpacer') {
          const spacer = document.createElement('div');
          spacer.className = 'mdui-action-spacer';
          row.appendChild(spacer);
        } else if (child.kind === 'action' && child.action) {
          const btn = this.renderButton(child.action, handlers, Boolean(block.attributes?.isEqualSplit));
          row.appendChild(btn);
        } else {
          row.appendChild(renderChild(child));
        }
      }
    }

    return row;
  }
}
