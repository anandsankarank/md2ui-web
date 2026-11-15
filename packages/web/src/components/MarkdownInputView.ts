import {
  MarkdownInput,
  evaluateRuleExpr,
  MarkdownRuleExprParser,
  TemplateInterpolator,
  resolveVariablePath
} from '@a-mdui/core';
import { MarkdownInlineView } from './MarkdownInlineView.js';

export interface InputChangeHandler {
  onValueChange: (id: string, value: unknown) => void;
  state: Record<string, unknown>;
}

export class MarkdownInputView {
  static render(
    input: MarkdownInput,
    handler: InputChangeHandler,
    customClass?: string
  ): HTMLElement {
    const resolvedId = TemplateInterpolator.interpolate(input.id, handler.state);
    const wrapper = document.createElement('div');
    wrapper.className = `mdui-input-wrapper ${customClass || ''}`.trim();
    wrapper.id = `wrapper_${resolvedId}`;

    // Evaluate dynamic disabled condition if any
    let isDisabled = input.disabled || false;
    if (input.disabledExpr) {
      try {
        const expr = MarkdownRuleExprParser.parse(input.disabledExpr);
        isDisabled = evaluateRuleExpr(expr, handler.state);
      } catch {
        // Fallback to static
      }
    }

    let displayLabel = input.label;
    const isSelectionType = input.typeOf === 'singleSelection' || input.typeOf === 'radio' || input.typeOf === 'select' || input.typeOf === 'selections' || input.typeOf === 'checkbox';
    if (input.notes && (!displayLabel || displayLabel === input.id || isSelectionType)) {
      displayLabel = input.notes.trim();
    }
    displayLabel = TemplateInterpolator.interpolate(displayLabel, handler.state);

    const resolvedGroup = input.group ? TemplateInterpolator.interpolate(input.group, handler.state) : undefined;
    let currentValue = resolveVariablePath(handler.state, resolvedId) ?? handler.state[resolvedId] ?? input.defaultValue ?? '';

    // Handle Radio / Single Selection (typeOf: singleSelection, radio, select)
    if (input.typeOf === 'singleSelection' || input.typeOf === 'radio' || input.typeOf === 'select') {
      const isCard = input.style === 'card';
      wrapper.classList.add('mdui-input-single-selection');
      wrapper.classList.add(isCard ? 'mdui-input-card-selection' : 'mdui-input-inline-selection');
      const label = document.createElement('label');
      label.className = `mdui-selection-label ${isCard ? 'mdui-selection-card' : ''}`.trim();
      label.id = `selection_label_${resolvedId}`;

      let isChecked = false;
      if (resolvedGroup) {
        isChecked = String(handler.state[resolvedGroup] ?? '') === String(resolvedId);
      } else {
        isChecked = Boolean(currentValue);
      }
      if (isChecked) label.classList.add('mdui-selected');

      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.className = 'mdui-selection-radio';
      radio.id = `input_${resolvedId}`;
      radio.name = resolvedGroup ? `radio_group_${resolvedGroup}` : `radio_${resolvedId}`;
      radio.setAttribute('data-input-key', resolvedGroup || resolvedId);
      radio.value = resolvedId;
      radio.checked = isChecked;
      radio.disabled = isDisabled;

      const textSpan = document.createElement('span');
      textSpan.className = 'mdui-selection-text';
      textSpan.appendChild(MarkdownInlineView.renderMarkdownText(displayLabel, handler.state));

      radio.addEventListener('change', () => {
        if (radio.checked) {
          if (resolvedGroup) {
            handler.onValueChange(resolvedGroup, resolvedId);
          } else {
            handler.onValueChange(resolvedId, true);
          }
        }
      });

      label.htmlFor = `input_${resolvedId}`;
      label.appendChild(radio);
      label.appendChild(textSpan);
      wrapper.appendChild(label);
      return wrapper;
    }

    // Handle Checkbox / Selections (e.g. albumFilter member cards or multi-select groups)
    if (input.typeOf === 'selections' || input.typeOf === 'checkbox') {
      const isCard = input.style === 'card';
      wrapper.classList.add('mdui-input-selections');
      wrapper.classList.add(isCard ? 'mdui-input-card-selection' : 'mdui-input-inline-selection');
      const label = document.createElement('label');
      label.className = `mdui-selection-label ${isCard ? 'mdui-selection-card' : ''}`.trim();
      label.id = `selection_label_${resolvedId}`;

      let isChecked = false;
      if (resolvedGroup && Array.isArray(handler.state[resolvedGroup])) {
        isChecked = (handler.state[resolvedGroup] as unknown[]).map(String).includes(String(resolvedId));
      } else {
        isChecked = Boolean(currentValue);
      }
      if (isChecked) label.classList.add('mdui-selected');

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'mdui-selection-checkbox';
      checkbox.id = `input_${resolvedId}`;
      checkbox.setAttribute('data-input-key', resolvedId);
      checkbox.checked = isChecked;
      checkbox.disabled = isDisabled;

      const textSpan = document.createElement('span');
      textSpan.className = 'mdui-selection-text';
      textSpan.appendChild(MarkdownInlineView.renderMarkdownText(displayLabel, handler.state));

      checkbox.addEventListener('change', () => {
        if (checkbox.checked) {
          label.classList.add('mdui-selected');
        } else {
          label.classList.remove('mdui-selected');
        }
        if (resolvedGroup) {
          const currentList = Array.isArray(handler.state[resolvedGroup]) ? [...(handler.state[resolvedGroup] as unknown[])] : [];
          const strId = String(resolvedId);
          const nextList = checkbox.checked
            ? [...currentList.filter(x => String(x) !== strId), strId]
            : currentList.filter(x => String(x) !== strId);
          handler.onValueChange(resolvedGroup, nextList);
        } else {
          handler.onValueChange(resolvedId, checkbox.checked);
        }
      });

      label.htmlFor = `input_${resolvedId}`;
      label.appendChild(checkbox);
      label.appendChild(textSpan);
      wrapper.appendChild(label);
      return wrapper;
    }

    // Handle Toggle Switch
    if (input.typeOf === 'toggle') {
      const label = document.createElement('label');
      label.className = 'mdui-toggle-label';
      label.id = `toggle_label_${resolvedId}`;

      const textSpan = document.createElement('span');
      textSpan.className = 'mdui-input-label';
      textSpan.appendChild(MarkdownInlineView.renderMarkdownText(displayLabel, handler.state));

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.id = `input_${resolvedId}`;
      checkbox.setAttribute('data-input-key', resolvedId);
      checkbox.checked = Boolean(currentValue);
      checkbox.disabled = isDisabled;
      checkbox.style.display = 'none';

      const switchEl = document.createElement('div');
      switchEl.className = 'mdui-toggle-switch';

      checkbox.addEventListener('change', () => {
        handler.onValueChange(resolvedId, checkbox.checked);
      });

      label.htmlFor = `input_${resolvedId}`;
      label.appendChild(textSpan);
      label.appendChild(checkbox);
      label.appendChild(switchEl);
      wrapper.appendChild(label);
      if (input.notes) {
        const notesEl = document.createElement('div');
        notesEl.className = 'mdui-input-notes';
        notesEl.appendChild(MarkdownInlineView.renderMarkdownText(input.notes, handler.state));
        wrapper.appendChild(notesEl);
      }
      return wrapper;
    }

    // Handle Progress Meter (typeOf: progress)
    if (input.typeOf === 'progress') {
      wrapper.classList.add('mdui-input-progress');

      let valNum = 0;
      const rawVal = input.attributes?.value ?? (input as any).value ?? handler.state[resolvedId] ?? input.defaultValue ?? 0;
      if (typeof rawVal === 'number') {
        valNum = rawVal;
      } else if (typeof rawVal === 'string') {
        const num = parseFloat(rawVal);
        valNum = isNaN(num) ? 0 : num;
      }

      let totNum = 100;
      const rawTot = input.attributes?.total ?? (input as any).total ?? 100;
      if (typeof rawTot === 'number') {
        totNum = rawTot;
      } else if (typeof rawTot === 'string') {
        const num = parseFloat(rawTot);
        totNum = isNaN(num) || num <= 0 ? 100 : num;
      }

      const fraction = totNum > 0 ? Math.max(0, Math.min(1, valNum / totNum)) : 0;
      const percent = Math.round(fraction * 100);

      const rawUnit = input.attributes?.unit ?? (input as any).unit ?? '';
      const unit = String(rawUnit).replace(/^["']|["']$/g, '').trim();
      let readout = '';
      if (unit === '%') {
        readout = `${percent}%`;
      } else if (unit) {
        readout = `${valNum} / ${totNum} ${unit}`;
      } else {
        readout = `${percent}%`;
      }

      const headerEl = document.createElement('div');
      headerEl.className = 'mdui-progress-header';

      const labelSpan = document.createElement('span');
      labelSpan.className = 'mdui-input-label';
      labelSpan.appendChild(MarkdownInlineView.renderMarkdownText(displayLabel, handler.state));

      const readoutSpan = document.createElement('span');
      readoutSpan.className = 'mdui-progress-readout';
      readoutSpan.textContent = readout;

      headerEl.appendChild(labelSpan);
      headerEl.appendChild(readoutSpan);
      wrapper.appendChild(headerEl);

      const trackEl = document.createElement('div');
      trackEl.className = 'mdui-progress-track';

      const statusStyle = (input.style || 'accent').toLowerCase();
      const fillEl = document.createElement('div');
      fillEl.className = `mdui-progress-fill mdui-progress-${statusStyle}`;
      fillEl.style.width = `${fraction * 100}%`;

      trackEl.appendChild(fillEl);
      wrapper.appendChild(trackEl);

      if (input.notes) {
        const notesEl = document.createElement('div');
        notesEl.className = 'mdui-input-notes';
        notesEl.appendChild(MarkdownInlineView.renderMarkdownText(input.notes, handler.state));
        wrapper.appendChild(notesEl);
      }
      return wrapper;
    }

    // Handle Searchable Picker (typeOf: searchablePicker)
    if (input.typeOf === 'searchablePicker') {
      wrapper.classList.add('mdui-input-searchable-picker');

      let optionsList: Array<{ id: string; label: string }> = [];
      const rawOpts = input.options || input.attributes?.options;
      if (Array.isArray(rawOpts)) {
        if (rawOpts.length === 1 && typeof rawOpts[0] === 'string' && Array.isArray(handler.state[rawOpts[0]])) {
          optionsList = (handler.state[rawOpts[0]] as any[]).map(item => {
            if (typeof item === 'object' && item !== null) {
              return {
                id: String(item.id ?? item.value ?? ''),
                label: String(item.label ?? item.title ?? item.name ?? item.id ?? '')
              };
            }
            return { id: String(item), label: String(item) };
          });
        } else {
          optionsList = rawOpts.map(item => {
            if (typeof item === 'object' && item !== null) {
              return {
                id: String((item as any).id ?? (item as any).value ?? ''),
                label: String((item as any).label ?? (item as any).title ?? (item as any).name ?? (item as any).id ?? '')
              };
            }
            return { id: String(item), label: String(item) };
          });
        }
      } else if (typeof rawOpts === 'string' && Array.isArray(handler.state[rawOpts])) {
        optionsList = (handler.state[rawOpts] as any[]).map(item => {
          if (typeof item === 'object' && item !== null) {
            return {
              id: String(item.id ?? item.value ?? ''),
              label: String(item.label ?? item.title ?? item.name ?? item.id ?? '')
            };
          }
          return { id: String(item), label: String(item) };
        });
      }

      if (displayLabel) {
        const labelEl = document.createElement('label');
        labelEl.className = 'mdui-input-label';
        labelEl.htmlFor = `input_${resolvedId}`;
        labelEl.appendChild(MarkdownInlineView.renderMarkdownText(displayLabel, handler.state));
        wrapper.appendChild(labelEl);
      }

      const matched = optionsList.find(o => o.id === String(currentValue));
      const currentLabel = (handler.state[`${resolvedId}_label`] as string) || matched?.label || (currentValue ? String(currentValue) : '');

      const triggerBtn = document.createElement('button');
      triggerBtn.type = 'button';
      triggerBtn.id = `input_${resolvedId}`;
      triggerBtn.className = 'mdui-searchable-picker-trigger mdui-input-control';
      triggerBtn.disabled = isDisabled;

      const triggerText = document.createElement('span');
      triggerText.className = 'mdui-searchable-picker-text';
      triggerText.textContent = currentLabel || input.placeholder || 'Select option...';
      if (!currentLabel) triggerText.classList.add('mdui-placeholder');

      const triggerIcon = document.createElement('span');
      triggerIcon.className = 'mdui-searchable-picker-icon';
      triggerIcon.innerHTML = '&#9662;'; // ▾

      triggerBtn.appendChild(triggerText);
      triggerBtn.appendChild(triggerIcon);
      wrapper.appendChild(triggerBtn);

      triggerBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (isDisabled) return;

        const overlay = document.createElement('div');
        overlay.className = 'mdui-picker-modal-overlay';

        const modal = document.createElement('div');
        modal.className = 'mdui-picker-modal';

        const modalHeader = document.createElement('div');
        modalHeader.className = 'mdui-picker-modal-header';

        const titleSpan = document.createElement('span');
        titleSpan.className = 'mdui-picker-modal-title';
        titleSpan.textContent = displayLabel || 'Select Option';

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'mdui-picker-modal-close';
        closeBtn.innerHTML = '&times;';
        closeBtn.onclick = () => overlay.remove();

        modalHeader.appendChild(titleSpan);
        modalHeader.appendChild(closeBtn);
        modal.appendChild(modalHeader);

        const searchInput = document.createElement('input');
        searchInput.type = 'search';
        searchInput.className = 'mdui-picker-search-input';
        searchInput.placeholder = input.placeholder || 'Search options...';
        modal.appendChild(searchInput);

        const listContainer = document.createElement('div');
        listContainer.className = 'mdui-picker-options-list';

        const renderOptions = (filterText: string) => {
          listContainer.innerHTML = '';
          const q = filterText.toLowerCase().trim();
          const filtered = optionsList.filter(o =>
            !q || o.label.toLowerCase().includes(q) || o.id.toLowerCase().includes(q)
          );

          if (filtered.length === 0) {
            const emptyMsg = document.createElement('div');
            emptyMsg.className = 'mdui-picker-empty';
            emptyMsg.textContent = 'No matching options found';
            listContainer.appendChild(emptyMsg);
            return;
          }

          for (const opt of filtered) {
            const itemBtn = document.createElement('button');
            itemBtn.type = 'button';
            itemBtn.className = 'mdui-picker-option-item';
            if (String(currentValue) === opt.id) {
              itemBtn.classList.add('mdui-selected');
            }
            const labelSpan = document.createElement('span');
            labelSpan.textContent = opt.label;
            itemBtn.appendChild(labelSpan);

            if (String(currentValue) === opt.id) {
              const checkSpan = document.createElement('span');
              checkSpan.innerHTML = '&#10003;';
              itemBtn.appendChild(checkSpan);
            }

            itemBtn.addEventListener('click', () => {
              handler.onValueChange(resolvedId, opt.id);
              handler.onValueChange(`${resolvedId}_label`, opt.label);
              overlay.remove();
            });

            listContainer.appendChild(itemBtn);
          }
        };

        searchInput.addEventListener('input', () => {
          renderOptions(searchInput.value);
        });

        renderOptions('');
        modal.appendChild(listContainer);
        overlay.appendChild(modal);

        overlay.onclick = (ev) => {
          if (ev.target === overlay) overlay.remove();
        };

        document.body.appendChild(overlay);
        setTimeout(() => searchInput.focus(), 50);
      });

      if (input.notes) {
        const notesEl = document.createElement('div');
        notesEl.className = 'mdui-input-notes';
        notesEl.appendChild(MarkdownInlineView.renderMarkdownText(input.notes, handler.state));
        wrapper.appendChild(notesEl);
      }
      return wrapper;
    }

    // Handle Segmented Control
    if (input.typeOf === 'segmented' && input.options && input.options.length > 0) {
      if (input.label) {
        const labelEl = document.createElement('div');
        labelEl.className = 'mdui-input-label';
        labelEl.appendChild(MarkdownInlineView.renderMarkdownText(input.label, handler.state));
        wrapper.appendChild(labelEl);
      }

      const options = Array.isArray(input.options) ? input.options.filter(Boolean) : [];
      let selectedValue = String(currentValue ?? '');
      if (!selectedValue && options.length > 0) {
        selectedValue = options[0];
      }

      if (input.style === 'menu') {
        wrapper.classList.add('mdui-input-segmented-menu');
        const select = document.createElement('select');
        select.id = `input_${resolvedId}`;
        select.className = 'mdui-select-control mdui-input-control';
        select.disabled = isDisabled;

        for (const opt of options) {
          const optionEl = document.createElement('option');
          optionEl.value = opt;
          optionEl.textContent = opt;
          if (selectedValue === opt) optionEl.selected = true;
          select.appendChild(optionEl);
        }

        select.addEventListener('change', () => {
          handler.onValueChange(resolvedId, select.value);
        });

        wrapper.appendChild(select);
      } else {
        const isChip = input.style === 'chip';
        const segmented = document.createElement('div');
        segmented.className = `mdui-segmented ${isChip ? 'mdui-segmented-chips' : ''}`.trim();

        for (const opt of options) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.id = `segmented_${resolvedId}_${opt}`;
          btn.setAttribute('data-input-key', resolvedId);
          btn.className = `mdui-segmented-btn ${isChip ? 'mdui-chip-btn' : ''}`.trim();
          btn.appendChild(MarkdownInlineView.renderMarkdownText(opt, handler.state));
          btn.disabled = isDisabled;
          if (selectedValue === opt) {
            btn.setAttribute('data-selected', 'true');
          }

          btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            segmented.querySelectorAll('.mdui-segmented-btn').forEach(b => b.removeAttribute('data-selected'));
            btn.setAttribute('data-selected', 'true');
            handler.onValueChange(resolvedId, opt);
          });

          segmented.appendChild(btn);
        }

        wrapper.appendChild(segmented);
      }

      if (input.notes) {
        const notesEl = document.createElement('div');
        notesEl.className = 'mdui-input-notes';
        notesEl.appendChild(MarkdownInlineView.renderMarkdownText(input.notes, handler.state));
        wrapper.appendChild(notesEl);
      }
      return wrapper;
    }

    // Handle Slider
    if (input.typeOf === 'slider') {
      const labelEl = document.createElement('div');
      labelEl.className = 'mdui-input-label';
      const updateSliderLabel = (val: unknown) => {
        labelEl.replaceChildren();
        labelEl.appendChild(MarkdownInlineView.renderMarkdownText(`${input.label}: ${val}`, handler.state));
      };
      updateSliderLabel(currentValue);

      const range = document.createElement('input');
      range.type = 'range';
      range.id = `input_${resolvedId}`;
      range.setAttribute('data-input-key', resolvedId);
      range.setAttribute('aria-label', input.label || resolvedId);
      range.setAttribute('aria-valuemin', String(input.min ?? 0));
      range.setAttribute('aria-valuemax', String(input.max ?? 100));
      range.setAttribute('aria-valuenow', String(currentValue));
      range.min = String(input.min ?? 0);
      range.max = String(input.max ?? 100);
      range.step = String(input.step ?? 1);
      range.value = String(currentValue);
      range.disabled = isDisabled;
      range.className = 'mdui-input-control';

      range.addEventListener('input', () => {
        range.setAttribute('aria-valuenow', range.value);
        updateSliderLabel(range.value);
        handler.onValueChange(resolvedId, Number(range.value));
      });

      wrapper.appendChild(labelEl);
      wrapper.appendChild(range);
      if (input.notes) {
        const notesEl = document.createElement('div');
        notesEl.className = 'mdui-input-notes';
        notesEl.appendChild(MarkdownInlineView.renderMarkdownText(input.notes, handler.state));
        wrapper.appendChild(notesEl);
      }
      return wrapper;
    }

    // Handle Textarea
    if (input.typeOf === 'textarea') {
      if (input.label && input.label !== input.id) {
        const labelEl = document.createElement('label');
        labelEl.className = 'mdui-input-label';
        labelEl.htmlFor = `input_${resolvedId}`;
        labelEl.appendChild(MarkdownInlineView.renderMarkdownText(input.label, handler.state));
        wrapper.appendChild(labelEl);
      }

      const textarea = document.createElement('textarea');
      textarea.id = `input_${resolvedId}`;
      textarea.setAttribute('data-input-key', resolvedId);
      textarea.className = 'mdui-input-control';
      textarea.rows = input.lines || 3;
      textarea.placeholder = input.placeholder || '';
      textarea.value = String(currentValue);
      textarea.disabled = isDisabled;

      textarea.addEventListener('input', () => {
        handler.onValueChange(resolvedId, textarea.value);
      });

      wrapper.appendChild(textarea);
      if (input.notes) {
        const notesEl = document.createElement('div');
        notesEl.className = 'mdui-input-notes';
        notesEl.appendChild(MarkdownInlineView.renderMarkdownText(input.notes, handler.state));
        wrapper.appendChild(notesEl);
      }
      return wrapper;
    }

    // Standard Text / Email / Password / Number / Phone / Date fields
    if (input.label && input.label !== input.id) {
      const labelEl = document.createElement('label');
      labelEl.className = 'mdui-input-label';
      labelEl.htmlFor = `input_${resolvedId}`;
      labelEl.appendChild(MarkdownInlineView.renderMarkdownText(input.label, handler.state));
      wrapper.appendChild(labelEl);
    }

    const control = document.createElement('input');
    control.id = `input_${resolvedId}`;
    control.setAttribute('data-input-key', resolvedId);
    control.className = 'mdui-input-control';
    control.placeholder = input.placeholder || '';
    control.value = String(currentValue);
    control.disabled = isDisabled;

    if (input.typeOf === 'password' || input.secure) {
      control.type = 'password';
    } else if (input.typeOf === 'number' || input.attributes?.type === 'number') {
      control.type = 'number';
      if (input.min !== undefined) control.min = String(input.min);
      if (input.max !== undefined) control.max = String(input.max);
      if (input.step !== undefined) control.step = String(input.step);
    } else if (input.typeOf === 'email' || input.attributes?.type === 'email') {
      control.type = 'email';
    } else if (input.typeOf === 'phone' || input.attributes?.type === 'phone' || input.attributes?.type === 'tel') {
      control.type = 'tel';
    } else if (input.typeOf === 'date' || input.typeOf === 'datepicker' || input.attributes?.type === 'date') {
      control.type = 'date';
    } else {
      control.type = 'text';
    }

    control.addEventListener('input', () => {
      const val = control.type === 'number' ? Number(control.value) : control.value;
      handler.onValueChange(resolvedId, val);
    });

    wrapper.appendChild(control);

    // Notes helper text if present
    if (input.notes) {
      const notesEl = document.createElement('div');
      notesEl.className = 'mdui-input-notes';
      notesEl.appendChild(MarkdownInlineView.renderMarkdownText(input.notes, handler.state));
      wrapper.appendChild(notesEl);
    }

    return wrapper;
  }
}
