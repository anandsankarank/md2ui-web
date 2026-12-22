import {
  MarkdownSAXParser,
  ParsedBlock,
  MarkdownTheme,
  MarkdownAction,
  MarkdownElementKind,
  MarkdownValidationEngine,
  MarkdownInput,
  ExpressionEvaluator,
  TemplateInterpolator
} from '@a-mdui/core';
import { MarkdownBlockView } from './components/MarkdownBlockView.js';
import { MarkdownConditionalView } from './components/MarkdownConditionalView.js';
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
  private resetScroll = false;
  private _isUserTouching = false;
  public activeTimers: Array<ReturnType<typeof setInterval>> = [];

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

  private _streamRafId: number | null = null;

  /**
   * Appends an incremental token chunk during streaming.
   * Progressively parses and updates the DOM at 60fps with automatic fence balancing.
   */
  public appendStreamChunk(chunk: string): void {
    this._content = (this._content || '') + chunk;
    this.scheduleStreamRender();
  }

  /**
   * Sets the current cumulative streaming content buffer.
   */
  public setStreamContent(partialMarkdown: string): void {
    this._content = partialMarkdown;
    this.scheduleStreamRender();
  }

  /**
   * Concludes active streaming and renders the complete, finalized document.
   */
  public endStream(finalMarkdown?: string): void {
    if (this._streamRafId !== null) {
      if (typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(this._streamRafId);
      }
      this._streamRafId = null;
    }
    if (finalMarkdown !== undefined) {
      this._content = finalMarkdown;
    }
    this.reparseAndRender();
  }

  private scheduleStreamRender(): void {
    if (this._streamRafId !== null) return;
    const raf = typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame : (fn: Function) => setTimeout(fn, 16);
    this._streamRafId = raf(() => {
      this._streamRafId = null;
      if (!this._content) return;
      const balanced = MarkdownSAXParser.balanceStreamingFences(this._content);
      this.parser.setVariables(this._values);
      this.cachedBlocks = this.parser.parseToBlocks(balanced);
      this.render();
    }) as any;
  }

  private handleWindowStreamMessage = (e: MessageEvent) => {
    if (!e.data || typeof e.data !== 'object') return;
    const streamMode = this.getAttribute('allow-window-stream');
    if (streamMode === null || streamMode === 'false') return;
    const allowedOrigin = this.getAttribute('stream-origin');
    if (allowedOrigin) {
      if (e.origin !== allowedOrigin) return;
    } else {
      const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
      if (!currentOrigin || currentOrigin === 'null' || e.origin !== currentOrigin) {
        return;
      }
    }
    if (e.data.type === 'a-mdui:stream-chunk' && typeof e.data.chunk === 'string') {
      this.appendStreamChunk(e.data.chunk);
    } else if (e.data.type === 'a-mdui:stream-content' && typeof e.data.content === 'string') {
      this.setStreamContent(e.data.content);
    } else if (e.data.type === 'a-mdui:stream-end') {
      this.endStream(typeof e.data.content === 'string' ? e.data.content : undefined);
    }
  };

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

  get customRegistry(): MarkdownCustomStyleRegistry {
    return this._registry;
  }

  set customRegistry(val: MarkdownCustomStyleRegistry) {
    this._registry = val;
    this.render();
  }

  public clearTimers(): void {
    for (const timer of this.activeTimers) {
      clearInterval(timer);
    }
    this.activeTimers = [];
    MarkdownConditionalView.clearTimers();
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

  private onTouchStart = () => { this._isUserTouching = true; };
  private onTouchEnd = () => { this._isUserTouching = false; };

  connectedCallback(): void {
    this.layout.attach(this);
    this.addEventListener('touchstart', this.onTouchStart, { passive: true });
    this.addEventListener('touchend', this.onTouchEnd, { passive: true });
    this.addEventListener('touchcancel', this.onTouchEnd, { passive: true });
    if (typeof window !== 'undefined') {
      window.addEventListener('message', this.handleWindowStreamMessage);
    }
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
    } else if (!this._content && this.textContent && this.textContent.trim()) {
      this._content = this.textContent.trim();
    }

    if (this.hasAttribute('src')) {
      this.fetchMarkdown(this.getAttribute('src')!);
    } else {
      this.reparseAndRender();
    }
  }

  disconnectedCallback(): void {
    this.removeEventListener('touchstart', this.onTouchStart);
    this.removeEventListener('touchend', this.onTouchEnd);
    this.removeEventListener('touchcancel', this.onTouchEnd);
    if (typeof window !== 'undefined') {
      window.removeEventListener('message', this.handleWindowStreamMessage);
    }
    if (this._streamRafId !== null) {
      if (typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(this._streamRafId);
      }
      this._streamRafId = null;
    }
    this.clearTimers();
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
        // Theme name string (e.g. "dark" or "light")
        if (newVal === 'dark' || newVal === 'light') {
          this.setAttribute('data-mdui-theme', newVal);
          if (newVal === 'dark') {
            this.classList.add('mdui-theme-dark');
            this.classList.remove('mdui-theme-light');
          } else {
            this.classList.remove('mdui-theme-dark');
            this.classList.add('mdui-theme-light');
          }
        }
      }
    } else if (name === 'markdown-padding' || name === 'padding') {
      if (newVal === null || newVal === 'false') {
        this.markdownPadding(false);
      } else {
        this.markdownPadding(newVal || true);
      }
    }
  }

  private isAllowedSrcUrl(urlStr: string): boolean {
    if (!urlStr) return false;
    const trimmed = urlStr.trim().toLowerCase();
    if (trimmed.startsWith('javascript:') || trimmed.startsWith('file:') || trimmed.startsWith('data:') || trimmed.startsWith('vbscript:')) {
      return false;
    }
    try {
      if (urlStr.startsWith('/') || urlStr.startsWith('./') || urlStr.startsWith('../')) {
        return true;
      }
      const parsed = new URL(urlStr, typeof window !== 'undefined' ? window.location.href : 'http://localhost');
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return false;
      }
      const host = parsed.hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '::1' ||
        host === '0.0.0.0' ||
        host.startsWith('127.') ||
        host.startsWith('169.254.') ||
        host.startsWith('10.') ||
        host.startsWith('192.168.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
      ) {
        if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
          return true;
        }
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  private async fetchMarkdown(url: string): Promise<void> {
    if (!this.isAllowedSrcUrl(url)) {
      console.warn('[A-MDUI] Blocked unsafe or private src URL:', url);
      return;
    }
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
    this.clearTimers();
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

    if (docVars['__rules__']) {
      this._values['__rules__'] = docVars['__rules__'];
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

    if (/\{\{[^}]*\b(?:countdown|relativeTime|relative)\b[^}]*\}\}/i.test(this._content)) {
      const timerId = setInterval(() => {
        const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
        const hasFocusedInput =
          activeEl &&
          this.contains(activeEl) &&
          (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT');
        if (!hasFocusedInput && !this._isUserTouching) {
          this.recomputeVariables();
          // Always refresh live countdown / relativeTime DOM bindings every second
          this.updateLiveBindings();
        }
      }, 1000);
      this.activeTimers.push(timerId);
    }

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

    const displayMode = (panelBlock?.panel?.displayMode || panelBlock?.panel?.attributes?.displayMode || 'sheet').toLowerCase();

    const overlay = document.createElement('div');
    overlay.className = `mdui-panel-overlay mdui-panel-${displayMode}-overlay`;
    overlay.setAttribute('data-panel', cleanId);

    const sheet = document.createElement('div');
    sheet.className = `mdui-panel-sheet mdui-panel-${displayMode}`;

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

  public render(): void {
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

    // Preserve open modal panels during re-render
    const activeOverlay = this.querySelector('.mdui-panel-overlay');

    // 4. Atomic child replacement: replaces all children in a single operation
    // This avoids collapsing container height to 0 and prevents scroll reset to top
    if (typeof this.replaceChildren === 'function') {
      this.replaceChildren(root);
    } else {
      this.innerHTML = '';
      this.appendChild(root);
    }

    if (activeOverlay) {
      this.appendChild(activeOverlay);
    }

    // 5. Restore scroll positions immediately and on next frame (unless navigation step changed)
    if (this.resetScroll) {
      this.resetScroll = false;
      if (typeof window !== 'undefined') {
        window.scrollTo(0, 0);
      }
      this.scrollTop = 0;
      let currParent: HTMLElement | null = this.parentElement;
      while (currParent) {
        if (currParent.scrollTop > 0) {
          currParent.scrollTop = 0;
        }
        currParent = currParent.parentElement;
      }
    } else {
      this.restoreScrollState(scrollStates);
    }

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

    const isNavigationKey =
      key === 'step' ||
      key === 'tab' ||
      key === 'page' ||
      key === 'view' ||
      key === 'activeTab' ||
      key.endsWith('Step');
    if (isNavigationKey) {
      this.resetScroll = true;
    }

    this.updateLiveBindings();
  }

  private recomputeVariables(): boolean {
    if (!this.computedVariables || Object.keys(this.computedVariables).length === 0) return false;

    let anyChanged = false;
    for (let pass = 0; pass < 5; pass++) {
      let changed = false;
      for (const [varName, formula] of Object.entries(this.computedVariables)) {
        const newVal = ExpressionEvaluator.evaluate(formula, this._values);
        if (newVal !== undefined && newVal !== this._values[varName]) {
          this._values[varName] = newVal;
          changed = true;
          anyChanged = true;
        }
      }
      if (!changed) break;
    }
    return anyChanged;
  }

  private handleAction(action: MarkdownAction): void {
    this.dispatchEvent(new CustomEvent('telemetry', {
      bubbles: true,
      composed: true,
      detail: { component: 'action', action: 'click', id: action.id }
    }));

    const allTriggers = action.trigger.triggers && action.trigger.triggers.length > 0
      ? action.trigger.triggers
      : [action.trigger];

    // RFC §8.2: Execute composite triggers strictly in authored sequence with early exit on submit validation failure
    for (const tr of allTriggers) {
      if (tr.type === 'submit') {
        let scopedFields: string[] | undefined;
        if (action.attributes?.variables) {
          scopedFields = action.attributes.variables.split(',').map(s => s.trim()).filter(Boolean);
        } else if (tr.payload) {
          const parenMatch = tr.payload.match(/\(([^)]+)\)/);
          if (parenMatch) {
            scopedFields = parenMatch[1].split(',').map(s => s.trim()).filter(Boolean);
          }
        }

        const validationRes = this.validateForm(scopedFields);
        if (!validationRes.valid) {
          this.dispatchEvent(new CustomEvent('validationError', {
            bubbles: true,
            composed: true,
            detail: {
              action,
              id: action.id,
              formId: tr.payload || action.id,
              values: { ...this._values },
              valid: false,
              errors: validationRes.errors
            }
          }));
          // RFC §8.2: Early exit when validation fails in compound action sequence
          return;
        }

        this.dispatchEvent(new CustomEvent('submit', {
          bubbles: true,
          composed: true,
          detail: {
            action,
            id: action.id,
            formId: tr.payload || action.id,
            values: { ...this._values },
            valid: true,
            errors: {}
          }
        }));
      } else if (tr.type === 'url') {
        const rawUrl = tr.payload || '';
        const url = TemplateInterpolator.interpolate(rawUrl, this._values).replace(/[\u0000-\u001f\u007f]/g, '').trim();
        const isRelative =
          (url.startsWith('/') && !url.startsWith('//')) ||
          url.startsWith('./') ||
          url.startsWith('../') ||
          url.startsWith('#');
        let isAllowedUrl = isRelative;
        if (!isAllowedUrl && url) {
          try {
            const parsed = new URL(url);
            isAllowedUrl =
              parsed.protocol === 'https:' ||
              parsed.protocol === 'http:' ||
              parsed.protocol === 'mailto:' ||
              parsed.protocol === 'tel:';
          } catch {
            isAllowedUrl = false;
          }
        }
        if (!isAllowedUrl) {
          console.warn('[A-MDUI] Blocked unsafe action URL scheme:', url);
          return;
        }
        if (typeof window !== 'undefined' && url) {
          const target = action.attributes?.target || '_blank';
          window.open(url, target, 'noopener,noreferrer');
        }
      } else if (tr.type === 'open-panel') {
        this.openPanel(tr.payload);
      } else if (tr.type === 'set') {
        if (tr.assignments && Object.keys(tr.assignments).length > 0) {
          for (const [k, v] of Object.entries(tr.assignments)) {
            const evaluated = this.evaluateActionValue(v);
            this.handleStateChange(k, evaluated);
          }
        } else if (tr.payload) {
          const eqIdx = tr.payload.indexOf('=');
          if (eqIdx !== -1) {
            const k = tr.payload.slice(0, eqIdx).trim();
            const v = tr.payload.slice(eqIdx + 1).trim();
            const evaluated = this.evaluateActionValue(v);
            this.handleStateChange(k, evaluated);
          }
        }
      } else if (tr.type === 'toggle') {
        const key = tr.payload.trim();
        const arrayMatch = key.match(/^([\w.]+)\s*\[\s*([^\]]+)\s*\]\.([\w.]+)$/);
        if (arrayMatch) {
          const arrName = arrayMatch[1];
          const indexOrId = arrayMatch[2];
          const prop = arrayMatch[3];
          const arr = this._values[arrName];
          if (Array.isArray(arr)) {
            const item = arr.find((it, idx) =>
              it && (
                (it as any).id === indexOrId ||
                String((it as any).id) === String(indexOrId) ||
                (it as any).key === indexOrId ||
                (!isNaN(Number(indexOrId)) && idx === Number(indexOrId))
              )
            );
            const cur = item ? Boolean(item[prop]) : false;
            this.handleStateChange(key, !cur);
          }
        } else {
          const cur = Boolean(this._values[key]);
          this.handleStateChange(key, !cur);
        }
      } else if (tr.type === 'copy' || (tr as any).type === 'clipboard') {
        const textToCopy = TemplateInterpolator.interpolate(tr.payload || '', this._values);
        if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(textToCopy).catch(() => {
            this.copyFallback(textToCopy);
          });
        } else {
          this.copyFallback(textToCopy);
        }
        this.dispatchEvent(new CustomEvent('copy', {
          bubbles: true,
          composed: true,
          detail: { action, text: textToCopy }
        }));
      } else if (tr.type === 'clear') {
        const key = tr.payload.trim();
        delete this._values[key];
        this.handleStateChange(key, undefined);
      } else if (tr.type === 'insert' || tr.type === 'insert-item') {
        let arrayKey = '';
        let itemPayload = '';
        const eqIdx = tr.payload.indexOf('=');
        const colonIdx = tr.payload.indexOf(':');
        if (eqIdx !== -1 && (colonIdx === -1 || eqIdx < colonIdx)) {
          arrayKey = tr.payload.slice(0, eqIdx).trim();
          itemPayload = tr.payload.slice(eqIdx + 1).trim();
        } else if (colonIdx !== -1) {
          arrayKey = tr.payload.slice(0, colonIdx).trim();
          itemPayload = tr.payload.slice(colonIdx + 1).trim();
        }

        if (arrayKey && itemPayload) {
          const evaluated = this.evaluateActionPayload(itemPayload);
          const isEmptyString = typeof evaluated === 'string' && evaluated.trim() === '';
          const isEmptyObj =
            evaluated !== null &&
            typeof evaluated === 'object' &&
            !Array.isArray(evaluated) &&
            ((typeof (evaluated as any).title === 'string' && (evaluated as any).title.trim() === '') ||
              (typeof (evaluated as any).name === 'string' && (evaluated as any).name.trim() === ''));
          if (!isEmptyString && !isEmptyObj && evaluated !== undefined && evaluated !== null) {
            const existing = this._values[arrayKey];
            const arr = Array.isArray(existing) ? [...existing] : [];
            arr.push(evaluated);
            this.handleStateChange(arrayKey, arr);
          }
        }
      } else if (tr.type === 'delete' || tr.type === 'remove-item') {
        let arrayKey = '';
        let matchTarget = '';
        const bracketOpen = tr.payload.indexOf('[');
        const bracketClose = tr.payload.lastIndexOf(']');
        const parenOpen = tr.payload.indexOf('(');
        const parenClose = tr.payload.lastIndexOf(')');
        const eqIdx = tr.payload.indexOf('=');
        const colonIdx = tr.payload.indexOf(':');

        if (bracketOpen !== -1 && bracketClose > bracketOpen) {
          arrayKey = tr.payload.slice(0, bracketOpen).trim();
          matchTarget = tr.payload.slice(bracketOpen + 1, bracketClose).trim();
        } else if (parenOpen !== -1 && parenClose > parenOpen) {
          arrayKey = tr.payload.slice(0, parenOpen).trim();
          matchTarget = tr.payload.slice(parenOpen + 1, parenClose).trim();
        } else if (eqIdx !== -1) {
          arrayKey = tr.payload.slice(0, eqIdx).trim();
          matchTarget = tr.payload.slice(eqIdx + 1).trim();
        } else if (colonIdx !== -1) {
          arrayKey = tr.payload.slice(0, colonIdx).trim();
          matchTarget = tr.payload.slice(colonIdx + 1).trim();
        }

        if (arrayKey && matchTarget) {
          let resolved = matchTarget;
          if (matchTarget.startsWith('$')) {
            const varVal = this._values[matchTarget.slice(1)];
            if (varVal !== undefined) resolved = String(varVal);
          }
          const cleanTarget = resolved.replace(/^["']|["']$/g, '').trim();
          const existing = this._values[arrayKey];
          if (Array.isArray(existing)) {
            const arr = [...existing];
            const numIdx = Number(cleanTarget);
            if (!isNaN(numIdx) && cleanTarget !== '' && numIdx >= 0 && numIdx < arr.length) {
              arr.splice(numIdx, 1);
            } else {
              const foundIdx = arr.findIndex((it) => {
                if (it && typeof it === 'object') {
                  const anyIt = it as any;
                  return anyIt.id === cleanTarget ||
                    String(anyIt.id) === cleanTarget ||
                    anyIt.taskId === cleanTarget ||
                    anyIt.key === cleanTarget ||
                    Object.values(anyIt).some(val => String(val) === cleanTarget);
                }
                return String(it) === cleanTarget;
              });
              if (foundIdx !== -1) {
                arr.splice(foundIdx, 1);
              }
            }
            this.handleStateChange(arrayKey, arr);
          }
        }
      }
    }

    // Always dispatch action event
    this.dispatchEvent(new CustomEvent('action', {
      bubbles: true,
      composed: true,
      detail: action
    }));
  }

  private copyFallback(text: string): void {
    if (typeof document === 'undefined') return;
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.top = '0';
    textArea.style.left = '0';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand('copy');
    } catch {
      // Ignored
    }
    document.body.removeChild(textArea);
  }

  private evaluateActionPayload(raw: string): any {
    const trimmed = raw.trim();
    if (!trimmed) return '';

    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      const inner = trimmed.slice(1, -1).trim();
      if (!inner) return {};
      const pairs = this.splitTopLevel(inner, ',');
      const obj: Record<string, any> = {};
      for (const pair of pairs) {
        const colon = this.firstUnquotedColon(pair);
        if (colon !== -1) {
          const k = pair.slice(0, colon).trim().replace(/^["']|["']$/g, '');
          const vStr = pair.slice(colon + 1).trim();
          if (k) {
            obj[k] = this.evaluateActionPayload(vStr);
          }
        }
      }
      return obj;
    }

    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      const inner = trimmed.slice(1, -1).trim();
      if (!inner) return [];
      const items = this.splitTopLevel(inner, ',');
      return items.map(it => this.evaluateActionPayload(it.trim()));
    }

    return this.evaluateActionValue(trimmed);
  }

  private evaluateActionValue(token: string): any {
    const trimmed = token.trim();
    if (!trimmed) return '';

    if (trimmed.toLowerCase() === 'uuid()') {
      return typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
            const r = (Math.random() * 16) | 0;
            return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
          });
    }

    if (trimmed.toLowerCase() === 'now()') {
      return new Date().toISOString();
    }

    if (trimmed.toLowerCase() === 'true') return true;
    if (trimmed.toLowerCase() === 'false') return false;

    if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
      const rawStr = trimmed.slice(1, -1);
      const replaced = rawStr.replace(/\$\{?([a-zA-Z0-9_.$@]+)\}?/g, (_, varName) => {
        const cleanVar = varName.replace(/^[$@]/, '');
        const val = this._values[cleanVar];
        return val !== undefined ? String(val) : '';
      });
      return TemplateInterpolator.interpolate(replaced, this._values);
    }

    if (!isNaN(Number(trimmed)) && trimmed !== '') {
      return Number(trimmed);
    }

    const plusMatch = trimmed.match(/^([\w$@.]+)\s*\+\s*([\d.]+)$/);
    const minusMatch = trimmed.match(/^([\w$@.]+)\s*-\s*([\d.]+)$/);
    if (plusMatch) {
      const varName = plusMatch[1].replace(/^[$@]/, '');
      const cur = Number(this._values[varName] ?? 0);
      return cur + Number(plusMatch[2]);
    }
    if (minusMatch) {
      const varName = minusMatch[1].replace(/^[$@]/, '');
      const cur = Number(this._values[varName] ?? 0);
      return cur - Number(minusMatch[2]);
    }

    try {
      const evalRes = ExpressionEvaluator.evaluate(trimmed, this._values);
      if (evalRes !== undefined && evalRes !== trimmed) {
        return evalRes;
      }
    } catch {
      // ignore
    }

    const cleanKey = trimmed.replace(/^[$@]/, '');
    if (this._values[cleanKey] !== undefined) {
      return this._values[cleanKey];
    }

    return trimmed;
  }

  private splitTopLevel(str: string, delimiter: string): string[] {
    const parts: string[] = [];
    let current = '';
    let inQuote = false;
    let quoteChar = '';
    let braceDepth = 0;
    let bracketDepth = 0;

    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if ((ch === '"' || ch === "'") && (i === 0 || str[i - 1] !== '\\')) {
        if (!inQuote) {
          inQuote = true;
          quoteChar = ch;
        } else if (ch === quoteChar) {
          inQuote = false;
        }
      } else if (!inQuote) {
        if (ch === '{') braceDepth++;
        else if (ch === '}') braceDepth--;
        else if (ch === '[') bracketDepth++;
        else if (ch === ']') bracketDepth--;
      }

      if (ch === delimiter && !inQuote && braceDepth === 0 && bracketDepth === 0) {
        parts.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    if (current.trim()) parts.push(current.trim());
    return parts;
  }

  private firstUnquotedColon(str: string): number {
    let inQuote = false;
    let quoteChar = '';
    let braceDepth = 0;
    let bracketDepth = 0;

    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if ((ch === '"' || ch === "'") && (i === 0 || str[i - 1] !== '\\')) {
        if (!inQuote) {
          inQuote = true;
          quoteChar = ch;
        } else if (ch === quoteChar) {
          inQuote = false;
        }
      } else if (!inQuote) {
        if (ch === '{') braceDepth++;
        else if (ch === '}') braceDepth--;
        else if (ch === '[') bracketDepth++;
        else if (ch === ']') bracketDepth--;
      }

      if (ch === ':' && !inQuote && braceDepth === 0 && bracketDepth === 0) {
        return i;
      }
    }
    return -1;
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
    const inputs = MarkdownValidationEngine.collectActiveInputs(this.cachedBlocks, this._values);
    const docRules =
      this._values['__rules__'] && typeof this._values['__rules__'] === 'object'
        ? (this._values['__rules__'] as Record<string, string[]>)
        : undefined;
    const res = MarkdownValidationEngine.validateAll(this.cachedBlocks, this._values, docRules, scopedFields);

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
  private _renderPending = false;
  private updateLiveBindings(): void {
    if (this._renderPending) return;
    this._renderPending = true;
    const schedule = typeof queueMicrotask === 'function' ? queueMicrotask : (fn: () => void) => setTimeout(fn, 0);
    schedule(() => {
      this._renderPending = false;
      this.render();
    });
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
