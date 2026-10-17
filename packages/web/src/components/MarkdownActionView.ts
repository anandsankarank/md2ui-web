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

      // Check confirm dialog attribute
      if (action.attributes?.confirm) {
        if (!window.confirm(action.attributes.confirm)) {
          return;
        }
      }

      const triggersToRun = action.trigger.triggers && action.trigger.triggers.length > 0
        ? action.trigger.triggers
        : [action.trigger];

      // RFC §8.2: Sequential execution with early exit on failure
      for (const tr of triggersToRun) {
        // Submit trigger: validate form; if validation fails, abort sequence!
        if (tr.type === 'submit') {
          let scopedFields: string[] | undefined;
          if (action.attributes?.variables) {
            scopedFields = action.attributes.variables.split(',').map(s => s.trim());
          } else if (tr.payload) {
            const match = tr.payload.match(/\(([^)]+)\)/);
            if (match) {
              scopedFields = match[1].split(',').map(s => s.trim());
            }
          }

          if (handlers.validateForm) {
            const validationRes = handlers.validateForm(scopedFields);
            if (!validationRes.valid) {
              // Early-exit: abort execution of all subsequent triggers
              handlers.onAction(action);
              return;
            }
          }
        }

        // 1. Trigger: set assignments
        if (tr.type === 'set' && tr.assignments) {
          for (const [rawK, rawV] of Object.entries(tr.assignments)) {
            const k = TemplateInterpolator.interpolate(rawK, state);
            let v = TemplateInterpolator.interpolate(rawV, state).trim();

            // Dynamic payload functions: RFC §6.6
            v = v.replace(/\buuid\(\)/g, () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `id_${Math.random().toString(36).slice(2, 10)}`));
            v = v.replace(/\b(timestamp|now)\(\)/g, () => new Date().toISOString());

            let parsedVal: unknown = v;

            if (v === 'true') {
              parsedVal = true;
            } else if (v === 'false') {
              parsedVal = false;
            } else if (!isNaN(Number(v)) && v !== '') {
              parsedVal = Number(v);
            } else if (v.startsWith('[') && v.endsWith(']')) {
              try {
                parsedVal = JSON.parse(v);
              } catch {
                parsedVal = v.slice(1, -1).split(',').map((s: string) => s.trim().replace(/^['"]|['"]$/g, ''));
              }
            } else if (/[+\-*/%?:<>=]|case\(|round\(/.test(v)) {
              const evaluated = ExpressionEvaluator.evaluate(v, state);
              if (evaluated !== undefined) parsedVal = evaluated;
            } else if (v.includes(',')) {
              parsedVal = v.split(',').map((s: string) => s.trim().replace(/^['"]|['"]$/g, ''));
            } else {
              parsedVal = v.replace(/^['"]|['"]$/g, '');
            }

            handlers.onSetState?.(k, parsedVal);
          }
        }

        // 2. Trigger: toggle boolean
        if (tr.type === ('toggle' as any)) {
          const key = TemplateInterpolator.interpolate(tr.payload || '', state).trim();
          const cur = Boolean(resolveVariablePath(state, key));
          handlers.onSetState?.(key, !cur);
        }

        // 3. Trigger: clear
        if (tr.type === ('clear' as any)) {
          const key = TemplateInterpolator.interpolate(tr.payload || '', state).trim();
          const cur = resolveVariablePath(state, key) ?? state[key];
          if (Array.isArray(cur)) {
            handlers.onSetState?.(key, []);
          } else {
            handlers.onSetState?.(key, '');
          }
        }

        // 4. Trigger: delete / remove from array
        if (tr.type === ('delete' as any) || tr.type === ('remove' as any)) {
          const payload = TemplateInterpolator.interpolate(tr.payload || '', state).trim();
          const arrMatch = payload.match(/^([\w.]+)\s*\[\s*(.*?)\s*\]$/);
          if (arrMatch) {
            const arrKey = arrMatch[1];
            const targetId = arrMatch[2].replace(/^{{|}}$/g, '').trim();
            const arr = (resolveVariablePath(state, arrKey) || state[arrKey]) as any[];
            if (Array.isArray(arr)) {
              const updated = arr.filter(item => {
                if (item && typeof item === 'object') {
                  return item.id !== targetId && item.key !== targetId;
                }
                return String(item) !== targetId;
              });
              handlers.onSetState?.(arrKey, updated);
            }
          }
        }

        // 5. Trigger: insert / push into array
        if (tr.type === ('insert' as any) || tr.type === ('push' as any)) {
          const payload = tr.payload.trim();
          const eqIdx = payload.indexOf('=');
          if (eqIdx !== -1) {
            const arrKey = payload.slice(0, eqIdx).trim();
            const arr = ((resolveVariablePath(state, arrKey) || state[arrKey]) as any[]) || [];
            if (Array.isArray(arr)) {
              const titleVal = String(state['newTaskTitle'] || 'New Sprint Task');
              if (titleVal.trim()) {
                const newItem = {
                  id: `task-${Date.now().toString(36).slice(-4)}`,
                  title: titleVal,
                  isCompleted: false
                };
                handlers.onSetState?.(arrKey, [...arr, newItem]);
                handlers.onSetState?.('newTaskTitle', '');
              }
            }
          }
        }
      }

      handlers.onAction(action);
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
