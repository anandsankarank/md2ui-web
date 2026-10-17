import {
  MarkdownSAXParser,
  ParsedBlock,
  MarkdownTheme,
  MarkdownAction,
  MarkdownElementKind,
  MarkdownValidationEngine,
  MarkdownInput,
  ExpressionEvaluator
} from '@a-mdui/core';
import { MarkdownBlockView } from './components/MarkdownBlockView.js';
import { AdaptiveVerticalLayout } from './adaptive/AdaptiveVerticalLayout.js';
import { applyTheme, defaultTheme } from './styles/themes.js';
import { MarkdownCustomStyleRegistry, globalCustomStyleRegistry } from './custom/MarkdownCustomStyleRegistry.js';

export type MarkdownPaddingInsets = {
  top?: number | string;
  leading?: number | string;
  bottom?: number | string;
  trailing?: number | string;
  left?: number | string;
  right?: number | string;
};

export type MarkdownPaddingValue = boolean | number | string | MarkdownPaddingInsets;

export class MarkdownView extends HTMLElement {
  static get observedAttributes(): string[] {
    return ['content', 'src', 'theme', 'markdown-padding', 'padding'];
  }

  private _content = '';
  private _values: Record<string, unknown> = {};
  private _theme: MarkdownTheme = defaultTheme;
  private _classNames: Partial<Record<MarkdownElementKind, string>> = {};
  private _registry: MarkdownCustomStyleRegistry = globalCustomStyleRegistry;
  private _markdownPadding: MarkdownPaddingValue = false;
  private computedVariables: Record<string, string> = {};

  private layout = new AdaptiveVerticalLayout();
  private parser = new MarkdownSAXParser();
  private cachedBlocks: ParsedBlock[] = [];
  private isRendering = false;

  constructor() {
    super();
  }

  get content(): string {
    return this._content;
  }

  set content(val: string) {
    if (this._content !== val) {
      this._content = val;
      this.reparseAndRender();
    }
  }

  get values(): Record<string, unknown> {
    return { ...this._values };
  }

  set values(val: Record<string, unknown>) {
    this._values = { ...this.parser.getVariables(), ...val };
    this.recomputeVariables();
    this.updateLiveBindings();
  }

  get theme(): MarkdownTheme {
    return this._theme;
  }

  set theme(val: MarkdownTheme) {
    this._theme = val;
    applyTheme(this, this._theme);
    if (this._theme.name) {
      this.setAttribute('data-mdui-theme', this._theme.name);
      if (this._theme.name.includes('dark')) {
        this.classList.add('mdui-theme-dark');
        this.classList.remove('mdui-theme-light');
      } else {
        this.classList.remove('mdui-theme-dark');
        this.classList.add('mdui-theme-light');
      }
    }
    this.render();
  }

  get classNames(): Partial<Record<MarkdownElementKind, string>> {
    return this._classNames;
  }

  set classNames(val: Partial<Record<MarkdownElementKind, string>>) {
    this._classNames = val;
    this.render();
  }

  get registry(): MarkdownCustomStyleRegistry {
    return this._registry;
  }

  set registry(val: MarkdownCustomStyleRegistry) {
    this._registry = val;
    this.render();
  }

  /**
   * Applies uniform or edge-specific padding to MarkdownView and registers it as the container inset
   * so child elements and bleed elements align and expand accurately (matching iOS .markdownPadding()).
   */
  markdownPadding(amount: MarkdownPaddingValue = 16): this {
    this.applyMarkdownPadding(amount);
    return this;
  }

  get paddingValue(): MarkdownPaddingValue {
    return this._markdownPadding;
  }

  set paddingValue(val: MarkdownPaddingValue) {
    this.applyMarkdownPadding(val);
  }

  getMarkdownPadding(): MarkdownPaddingValue {
    return this._markdownPadding;
  }

  private applyMarkdownPadding(val: MarkdownPaddingValue): void {
    this._markdownPadding = val;
    if (val === false || val === 'false' || val === 'none') {
      this.style.padding = '';
      this.style.removeProperty('--mdui-container-padding');
      this.classList.remove('mdui-padded');
      if (this.getAttribute('markdown-padding') && this.getAttribute('markdown-padding') !== 'false') {
        this.removeAttribute('markdown-padding');
      }
      return;
    }

    let padStr = '16px';
    if (val === true || val === '' || val === 'true') {
      padStr = '16px';
    } else if (typeof val === 'number') {
      padStr = `${val}px`;
    } else if (typeof val === 'string') {
      padStr = val;
    } else if (typeof val === 'object' && val !== null) {
      const top = typeof val.top === 'number' ? `${val.top}px` : (val.top ?? '0px');
      const right = typeof val.trailing === 'number' ? `${val.trailing}px` : (val.trailing ?? (typeof val.right === 'number' ? `${val.right}px` : (val.right ?? '0px')));
      const bottom = typeof val.bottom === 'number' ? `${val.bottom}px` : (val.bottom ?? '0px');
      const left = typeof val.leading === 'number' ? `${val.leading}px` : (val.leading ?? (typeof val.left === 'number' ? `${val.left}px` : (val.left ?? '0px')));
      padStr = `${top} ${right} ${bottom} ${left}`;
    }

    this.style.padding = padStr;
    this.style.setProperty('--mdui-container-padding', padStr);
    this.classList.add('mdui-padded');
    if (this.getAttribute('markdown-padding') !== padStr) {
      this.setAttribute('markdown-padding', padStr);
    }
  }

  connectedCallback(): void {
    this.layout.attach(this);
    applyTheme(this, this._theme);
    if (!this.hasAttribute('data-mdui-theme') && this._theme.name) {
      this.setAttribute('data-mdui-theme', this._theme.name);
    }

    if (this.hasAttribute('markdown-padding')) {
      const attr = this.getAttribute('markdown-padding');
      this.markdownPadding((attr !== null && attr !== 'false') ? (attr || true) : false);
    } else if (this.hasAttribute('padding')) {
      const attr = this.getAttribute('padding');
      this.markdownPadding((attr !== null && attr !== 'false') ? (attr || true) : false);
    }

    if (this.hasAttribute('content')) {
      this._content = this.getAttribute('content') || '';
    }

    if (this.hasAttribute('src')) {
      this.fetchMarkdown(this.getAttribute('src')!);
    } else {
      this.reparseAndRender();
    }
  }

  disconnectedCallback(): void {
    this.layout.detach();
  }

  attributeChangedCallback(name: string, _oldVal: string, newVal: string): void {
    if (name === 'content') {
      this.content = newVal;
    } else if (name === 'src' && newVal) {
      this.fetchMarkdown(newVal);
    } else if (name === 'theme') {
      try {
        this.theme = JSON.parse(newVal);
      } catch {
        // Theme name
      }
    } else if (name === 'markdown-padding' || name === 'padding') {
      if (newVal === null || newVal === 'false') {
        this.markdownPadding(false);
      } else {
        this.markdownPadding(newVal || true);
      }
    }
  }

  private async fetchMarkdown(url: string): Promise<void> {
    try {
      const res = await fetch(url);
      if (res.ok) {
        this.content = await res.text();
      }
    } catch (e) {
      console.error('Failed to load markdown from src:', url, e);
    }
  }

  private reparseAndRender(): void {
    if (!this._content) {
      this.innerHTML = '';
      return;
    }

    this.parser.setVariables(this._values);
    this.cachedBlocks = this.parser.parseToBlocks(this._content);

    // Initialize variables declared via @variable(...) in MDUI files
    const docVars = this.parser.getVariables();
    let hasNewVars = false;
    for (const [k, v] of Object.entries(docVars)) {
      if (!k.startsWith('__') && this._values[k] === undefined) {
        this._values[k] = v;
        hasNewVars = true;
      }
    }

    const computedMap = docVars['__computed_vars__'] as Record<string, string> | undefined;
    if (computedMap) {
      this.computedVariables = { ...this.computedVariables, ...computedMap };
    }
    this.recomputeVariables();

    // Initialize default values from input elements (e.g. segmented default="Staging") if not set
    const inputs = this.collectAllInputs(this.cachedBlocks);
    for (const input of inputs) {
      if (input.defaultValue !== undefined && this._values[input.id] === undefined) {
        this._values[input.id] = input.defaultValue;
        hasNewVars = true;
      }
    }

    this.collectPanels();
    this.render();

    if (hasNewVars) {
      this.dispatchEvent(new CustomEvent('valuesChange', {
        bubbles: true,
        composed: true,
        detail: { key: '@init', value: this._values, values: { ...this._values } }
      }));
    }
  }

  private panels: Record<string, ParsedBlock> = {};

  private collectPanels(): void {
    this.panels = {};
    for (const b of this.cachedBlocks) {
      if (b.kind === 'panel' && b.panel) {
        this.panels[b.panel.id] = b;
      }
    }
  }

  openPanel(panelId: string): void {
    const cleanId = panelId.replace(/^open-panel:|^panel:|^>>>\s*/, '').split(';')[0].trim();
    const panelBlock = this.panels[cleanId];
    if (!panelBlock && !this.querySelector(`.mdui-panel-overlay[data-panel="${cleanId}"]`)) {
      // Dispatch event so host app can also handle or display
      this.dispatchEvent(new CustomEvent('openPanel', {
        bubbles: true,
        composed: true,
        detail: { panelId: cleanId }
      }));
      return;
    }

    // Remove existing overlay if any
    this.querySelectorAll('.mdui-panel-overlay').forEach(el => el.remove());

    const overlay = document.createElement('div');
    overlay.className = 'mdui-panel-overlay';
    overlay.setAttribute('data-panel', cleanId);

    const sheet = document.createElement('div');
    sheet.className = 'mdui-panel-sheet';

    const header = document.createElement('div');
    header.className = 'mdui-panel-header';

    const titleEl = document.createElement('h3');
    titleEl.className = 'mdui-panel-title';
    titleEl.textContent = panelBlock?.panel?.title || panelBlock?.panel?.attributes?.title || cleanId;

    const closeBtn = document.createElement('button');
    closeBtn.className = 'mdui-panel-close';
    closeBtn.innerHTML = '&times;';
    closeBtn.onclick = () => overlay.remove();

    header.appendChild(titleEl);
    header.appendChild(closeBtn);
    sheet.appendChild(header);

    const body = document.createElement('div');
    body.className = 'mdui-panel-body';

    if (panelBlock && panelBlock.panel?.content) {
      // Parse panel content
      const panelBlocks = this.parser.parseToBlocks(panelBlock.panel.content);
      for (const pb of panelBlocks) {
        body.appendChild(MarkdownBlockView.renderBlock({
          block: pb,
          state: this._values,
          onStateChange: (k, v) => this.handleStateChange(k, v),
          onAction: (act) => this.handleAction(act),
          theme: this._theme
        }));
      }
    } else if (panelBlock && panelBlock.children) {
      for (const child of panelBlock.children) {
        body.appendChild(MarkdownBlockView.renderBlock({
          block: child,
          state: this._values,
          onStateChange: (k, v) => this.handleStateChange(k, v),
          onAction: (act) => this.handleAction(act),
          theme: this._theme
        }));
      }
    }

    sheet.appendChild(body);
    overlay.appendChild(sheet);

    overlay.onclick = (e) => {
      if (e.target === overlay) overlay.remove();
    };

    this.appendChild(overlay);

    this.dispatchEvent(new CustomEvent('openPanel', {
      bubbles: true,
      composed: true,
      detail: { panelId: cleanId, panel: panelBlock?.panel }
    }));
  }

  private captureScrollState(): Array<{ el: Element | Window; top: number; left: number }> {
    const states: Array<{ el: Element | Window; top: number; left: number }> = [];

    let curr: Element | null = this;
    while (curr) {
      if (curr.scrollTop > 0 || curr.scrollLeft > 0) {
        states.push({ el: curr, top: curr.scrollTop, left: curr.scrollLeft });
      }
      curr = curr.parentElement;
    }

    if (typeof window !== 'undefined') {
      const winTop = window.scrollY || document.documentElement?.scrollTop || document.body?.scrollTop || 0;
      const winLeft = window.scrollX || document.documentElement?.scrollLeft || document.body?.scrollLeft || 0;
      if (winTop > 0 || winLeft > 0) {
        states.push({ el: window, top: winTop, left: winLeft });
      }
    }

    return states;
  }

  private restoreScrollState(states: Array<{ el: Element | Window; top: number; left: number }>): void {
    const apply = () => {
      for (const { el, top, left } of states) {
        if (el === window) {
          window.scrollTo(left, top);
        } else if ('scrollTop' in el) {
          (el as Element).scrollTop = top;
          (el as Element).scrollLeft = left;
        }
      }
    };

    apply();
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(apply);
    }
  }

  private render(): void {
    if (this.isRendering) return;
    this.isRendering = true;

    // 1. Preserve scroll positions of all scroll containers
    const scrollStates = this.captureScrollState();

    // 2. Preserve focus and cursor selection during state updates
    const activeEl = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
    const activeId = activeEl?.id || (activeEl as any)?.dataset?.inputKey;
    let selStart = 0;
    let selEnd = 0;
    if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
      try {
        selStart = (activeEl as HTMLInputElement).selectionStart || 0;
        selEnd = (activeEl as HTMLInputElement).selectionEnd || 0;
      } catch {
        // Some input types don't support selectionStart
      }
    }

    // 3. Build new DOM tree in memory first (without destroying existing DOM)
    const root = document.createElement('div');
    root.className = `mdui-root ${this._classNames.root || ''}`.trim();

    for (const block of this.cachedBlocks) {
      // Don't render modal panels directly in the document flow
      if (block.kind === 'panel') continue;

      const el = MarkdownBlockView.renderBlock({
        block,
        state: this._values,
        onStateChange: (key, val) => this.handleStateChange(key, val),
        onAction: (act) => this.handleAction(act),
        validateForm: (scoped) => this.validateForm(scoped),
        registry: this._registry,
        theme: {
          ...this._theme,
          classNames: { ...this._theme.classNames, ...this._classNames }
        }
      });
      root.appendChild(el);
    }

    // 4. Atomic child replacement: replaces all children in a single operation
    // This avoids collapsing container height to 0 and prevents scroll reset to top
    if (typeof this.replaceChildren === 'function') {
      this.replaceChildren(root);
    } else {
      this.innerHTML = '';
      this.appendChild(root);
    }

    // 5. Restore scroll positions immediately and on next frame
    this.restoreScrollState(scrollStates);

    // 6. Restore focus and selection if element was active
    if (activeId) {
      const elToFocus = this.querySelector(`#${activeId}`) ||
                        this.querySelector(`[data-input-key="${activeId}"]`);
      if (elToFocus && typeof (elToFocus as HTMLElement).focus === 'function') {
        (elToFocus as HTMLElement).focus({ preventScroll: true });
        if ('setSelectionRange' in elToFocus && typeof (elToFocus as any).setSelectionRange === 'function') {
          try {
            (elToFocus as any).setSelectionRange(selStart, selEnd);
          } catch {
            // ignore
          }
        }
      }
    }

    this.isRendering = false;
  }

  /**
   * Updates state live without resetting cursor focus.
   */
  private handleStateChange(key: string, value: unknown): void {
    this._values[key] = value;

    // Mutate structured array if key matches array indexing: e.g. tasks[task-1].isCompleted or tasks[0].isCompleted
    const arrayMatch = key.match(/^([\w.]+)\s*\[\s*([^\]]+)\s*\]\.([\w.]+)$/);
    if (arrayMatch) {
      const arrName = arrayMatch[1];
      const indexOrId = arrayMatch[2];
      const prop = arrayMatch[3];
      const arr = this._values[arrName];
      if (Array.isArray(arr)) {
        this._values[arrName] = arr.map((item, idx) => {
          if (
            item &&
            typeof item === 'object' &&
            ((item as any).id === indexOrId || String((item as any).id) === String(indexOrId) || (item as any).key === indexOrId || (!isNaN(Number(indexOrId)) && idx === Number(indexOrId)))
          ) {
            return { ...(item as Record<string, unknown>), [prop]: value };
          }
          return item;
        });
      }
    } else if (key.includes('.')) {
      // Sync nested dot path into nested object: e.g. user.profile.name
      const parts = key.split('.');
      let cur: any = this._values;
      for (let i = 0; i < parts.length - 1; i++) {
        if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') {
          cur[parts[i]] = {};
        }
        cur = cur[parts[i]];
      }
      cur[parts[parts.length - 1]] = value;
    }

    // Recompute any reactive computed expressions (@variable)
    this.recomputeVariables();

    // Dispatch valuesChange CustomEvent for two-way binding
    this.dispatchEvent(new CustomEvent('valuesChange', {
      bubbles: true,
      composed: true,
      detail: { key, value, values: { ...this._values } }
    }));

    // Clear validation error on the modified input if any
    const wrapper = this.querySelector(`#wrapper_${key}`);
    if (wrapper) {
      wrapper.querySelector('.mdui-input-invalid')?.classList.remove('mdui-input-invalid');
      const err = wrapper.querySelector('.mdui-input-error') as HTMLElement | null;
      if (err) {
        err.textContent = '';
        err.style.display = 'none';
      }
    }

    this.updateLiveBindings();
  }

  private recomputeVariables(): void {
    if (!this.computedVariables || Object.keys(this.computedVariables).length === 0) return;

    for (let pass = 0; pass < 5; pass++) {
      let changed = false;
      for (const [varName, formula] of Object.entries(this.computedVariables)) {
        const newVal = ExpressionEvaluator.evaluate(formula, this._values);
        if (newVal !== undefined && newVal !== this._values[varName]) {
          this._values[varName] = newVal;
          changed = true;
        }
      }
      if (!changed) break;
    }
  }

  private handleAction(action: MarkdownAction): void {
    const allTriggers = action.trigger.triggers && action.trigger.triggers.length > 0
      ? action.trigger.triggers
      : [action.trigger];

    for (const tr of allTriggers) {
      // If open-panel trigger: open panel sheet
      if (tr.type === 'open-panel') {
        this.openPanel(tr.payload);
      }
    }

    // If submit trigger: validate inputs
    if (action.trigger.type === 'submit') {
      let scopedFields: string[] | undefined;
      if (action.attributes?.variables) {
        scopedFields = action.attributes.variables.split(',').map(s => s.trim());
      } else if (action.trigger?.payload) {
        const match = action.trigger.payload.match(/\(([^)]+)\)/);
        if (match) {
          scopedFields = match[1].split(',').map(s => s.trim());
        }
      }

      const validationRes = this.validateForm(scopedFields);
      this.dispatchEvent(new CustomEvent('submit', {
        bubbles: true,
        composed: true,
        detail: {
          action,
          values: { ...this._values },
          valid: validationRes.valid,
          errors: validationRes.errors
        }
      }));
    }

    // Always dispatch action event
    this.dispatchEvent(new CustomEvent('action', {
      bubbles: true,
      composed: true,
      detail: action
    }));
  }

  private collectAllInputs(blocks: ParsedBlock[]): MarkdownInput[] {
    const inputs: MarkdownInput[] = [];
    const walk = (b: ParsedBlock) => {
      if (b.kind === 'input' && b.input) {
        inputs.push(b.input);
      }
      if (b.children && b.children.length > 0) {
        for (const child of b.children) {
          walk(child);
        }
      }
      if (b.elseChildren && b.elseChildren.length > 0) {
        for (const child of b.elseChildren) {
          walk(child);
        }
      }
      if (b.defaultChildren && b.defaultChildren.length > 0) {
        for (const child of b.defaultChildren) {
          walk(child);
        }
      }
      if (b.switchCases && b.switchCases.length > 0) {
        for (const sc of b.switchCases) {
          if (sc.children && sc.children.length > 0) {
            for (const child of sc.children) {
              walk(child);
            }
          }
        }
      }
    };
    for (const b of blocks) {
      walk(b);
    }
    return inputs;
  }

  public validateForm(scopedFields?: string[]): { valid: boolean; errors: Record<string, string> } {
    const inputs = this.collectAllInputs(this.cachedBlocks);
    const res = MarkdownValidationEngine.validateForm(inputs, this._values, scopedFields);

    for (const input of inputs) {
      const wrapper = this.querySelector(`#wrapper_${input.id}`);
      if (!wrapper) continue;

      const control =
        wrapper.querySelector('.mdui-input-control') ||
        wrapper.querySelector('.mdui-selection-card') ||
        wrapper.querySelector('.mdui-selection-label') ||
        wrapper;

      const errorMsg = res.errors[input.id] || (input.group ? res.errors[input.group] : undefined);
      let errorEl = wrapper.querySelector('.mdui-input-error') as HTMLElement | null;

      if (errorMsg) {
        control.classList.add('mdui-input-invalid');
        if (!errorEl) {
          errorEl = document.createElement('div');
          errorEl.className = 'mdui-input-error';
          wrapper.appendChild(errorEl);
        }
        errorEl.textContent = errorMsg;
        errorEl.style.display = 'block';
      } else if (!scopedFields || scopedFields.includes(input.id) || (input.group && scopedFields.includes(input.group))) {
        control.classList.remove('mdui-input-invalid');
        if (errorEl) {
          errorEl.textContent = '';
          errorEl.style.display = 'none';
        }
      }
    }

    return res;
  }

  /**
   * Updates conditional blocks, interpolations, and live expressions
   * without re-parsing the AST.
   */
  private updateLiveBindings(): void {
    this.render();
  }
}

// Automatically register custom element as <a-mdui> and provide backwards compatibility for <markdown-view>
if (typeof customElements !== 'undefined') {
  if (!customElements.get('a-mdui')) {
    customElements.define('a-mdui', MarkdownView);
  }
  if (!customElements.get('markdown-view')) {
    class LegacyMarkdownView extends MarkdownView {}
    customElements.define('markdown-view', LegacyMarkdownView);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'a-mdui': MarkdownView;
    'markdown-view': MarkdownView;
  }
}
