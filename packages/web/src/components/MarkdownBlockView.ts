import {
  ParsedBlock,
  InlineSpan,
  MarkdownAction,
  MarkdownTheme,
  MarkdownElementKind,
  TemplateInterpolator,
  evaluateRuleExpr,
  MarkdownRuleExprParser,
  resolveVariablePath
} from '@a-mdui/core';
import { MarkdownMetricView } from './MarkdownMetricView.js';
import { MarkdownActionView, ActionDispatchHandler } from './MarkdownActionView.js';
import { MarkdownInputView } from './MarkdownInputView.js';
import { MarkdownAccordionView } from './MarkdownAccordionView.js';
import { MarkdownConditionalView } from './MarkdownConditionalView.js';
import { MarkdownTableView } from './MarkdownTableView.js';
import { MarkdownSkeletonView } from './MarkdownSkeletonView.js';
import { MarkdownMediaView } from './MarkdownMediaView.js';
import { MarkdownChartView } from './MarkdownChartView.js';
import { MarkdownCarouselView } from './MarkdownCarouselView.js';
import { MarkdownCustomStyleRegistry } from '../custom/MarkdownCustomStyleRegistry.js';

function isSafeUrl(url?: string): boolean {
  if (!url) return false;
  const cleaned = url.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  const lower = cleaned.toLowerCase();
  if (lower === '#' || lower === '' || lower === 'about:blank') return false;
  if (
    (cleaned.startsWith('/') && !cleaned.startsWith('//')) ||
    cleaned.startsWith('./') ||
    cleaned.startsWith('../') ||
    cleaned.startsWith('?') ||
    (cleaned.startsWith('#') && cleaned.length > 1)
  ) {
    return true;
  }
  try {
    const parsed = new URL(cleaned);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    );
  } catch {
    return !cleaned.includes(':');
  }
}

export interface RenderBlockOptions {
  block: ParsedBlock;
  state: Record<string, unknown>;
  onStateChange: (key: string, value: unknown) => void;
  onAction: (action: MarkdownAction) => void;
  registry?: MarkdownCustomStyleRegistry;
  theme?: MarkdownTheme;
  validateForm?: (scopedFields?: string[]) => { valid: boolean; errors: Record<string, string> };
}

export class MarkdownBlockView {
  static renderBlock(options: RenderBlockOptions): HTMLElement {
    const { block, state, onStateChange, onAction, registry, theme } = options;

    // 1. Check for consumer override in custom registry
    if (registry) {
      const override =
        registry.getOverride(block.kind) ||
        (block.kind === 'codeBlock' ? registry.getOverride('code') : undefined);
      if (override) {
        const rendered = override({
          block,
          state,
          onStateChange,
          onAction: (e) => onAction(e.detail),
          renderChildren: () => (block.children || []).map(child => this.renderBlock({ ...options, block: child }))
        });
        if (typeof rendered === 'string') {
          const wrapper = document.createElement('div');
          wrapper.innerHTML = rendered;
          return wrapper;
        }
        return rendered;
      }
    }

    const classNames = theme?.classNames || {};
    const actionHandler: ActionDispatchHandler = {
      onAction,
      onSetState: onStateChange,
      validateForm: options.validateForm,
      state
    };

    switch (block.kind) {
      case 'heading': {
        const level = Math.min(Math.max(block.level || 1, 1), 6);
        const heading = document.createElement(`h${level}`);
        const headingKey = `heading${level}` as MarkdownElementKind;
        const customHeadingClass = classNames[headingKey] || classNames.heading;
        const inlineClass = block.attributes?.customClass ? String(block.attributes.customClass) : '';
        heading.className = `mdui-heading mdui-h${level} ${customHeadingClass || ''} ${inlineClass}`.trim();
        const rawText = block.spans ? block.spans.map(s => s.content || '').join(' ').trim() : '';
        if (rawText) {
          const slug = rawText.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
          if (slug) heading.id = slug;
        }
        heading.appendChild(this.renderSpans(block.spans, state, actionHandler));
        return heading;
      }

      case 'metric': {
        return MarkdownMetricView.render(
          block,
          state,
          (spans) => this.renderSpans(spans, state, actionHandler),
          classNames.metric
        );
      }

      case 'paragraph': {
        const p = document.createElement('p');
        p.className = `mdui-paragraph ${classNames.paragraph || ''}`.trim();
        p.appendChild(this.renderSpans(block.spans, state, actionHandler));
        return p;
      }

      case 'blockquote': {
        const bq = document.createElement('blockquote');
        bq.className = `mdui-blockquote ${classNames.blockquote || ''}`.trim();
        if (block.spans && block.spans.length > 0) {
          bq.appendChild(this.renderSpans(block.spans, state, actionHandler));
        } else if (block.rawText) {
          bq.textContent = block.rawText;
        }
        return bq;
      }

      case 'codeBlock': {
        const wrapper = document.createElement('div');
        wrapper.className = 'mdui-code-wrapper';

        const pre = document.createElement('pre');
        pre.className = `mdui-code-block ${classNames.codeBlock || ''}`.trim();
        const code = document.createElement('code');
        if (block.codeLanguage) {
          code.className = `language-${block.codeLanguage}`;
        }
        code.textContent = block.rawText || '';
        pre.appendChild(code);
        wrapper.appendChild(pre);

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'mdui-code-copy-btn';
        copyBtn.setAttribute('aria-label', 'Copy code to clipboard');
        copyBtn.setAttribute('title', 'Copy code');
        copyBtn.innerHTML = '<span class="mdui-code-copy-icon">📋</span>';
        copyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const text = block.rawText || '';
          if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).catch(() => {
              MarkdownBlockView.copyToClipboardFallback(text);
            });
          } else {
            MarkdownBlockView.copyToClipboardFallback(text);
          }
          copyBtn.innerHTML = '<span class="mdui-code-copy-icon">✓</span>';
          copyBtn.classList.add('mdui-copied');
          setTimeout(() => {
            copyBtn.innerHTML = '<span class="mdui-code-copy-icon">📋</span>';
            copyBtn.classList.remove('mdui-copied');
          }, 1500);
        });
        wrapper.appendChild(copyBtn);
        return wrapper;
      }

      case 'table': {
        return MarkdownTableView.render(
          block,
          (p) => this.renderSpans(p.spans, state, actionHandler),
          classNames.table
        );
      }

      case 'list': {
        const listEl = document.createElement(block.isOrderedList ? 'ol' : 'ul');
        listEl.className = `mdui-list ${classNames.list || ''}`.trim();
        if (block.isOrderedList && block.listStart) {
          listEl.setAttribute('start', String(block.listStart));
        }

        if (block.children) {
          for (const item of block.children) {
            const li = document.createElement('li');
            li.className = `mdui-list-item ${classNames.listItem || ''}`.trim();
            if (item.children) {
              for (const child of item.children) {
                li.appendChild(this.renderBlock({ ...options, block: child }));
              }
            } else if (item.spans) {
              li.appendChild(this.renderSpans(item.spans, state, actionHandler));
            }
            listEl.appendChild(li);
          }
        }
        return listEl;
      }

      case 'divider': {
        const hr = document.createElement('hr');
        const bleedClass = block.isDividerBleed ? 'mdui-bleed' : '';
        hr.className = `mdui-divider ${bleedClass} ${classNames.divider || ''}`.trim();
        if (block.isDividerBleed) {
          hr.setAttribute('data-layout-bleed', 'true');
        }
        return hr;
      }

      case 'image':
      case 'media': {
        return MarkdownMediaView.render(block, classNames.media || classNames.image);
      }

      case 'action': {
        if (!block.action) return document.createElement('div');
        return MarkdownActionView.renderButton(
          block.action,
          actionHandler,
          Boolean(block.attributes?.equalGrow),
          classNames.action
        );
      }

      case 'actionRow': {
        return MarkdownActionView.renderRow(block, actionHandler, (c) => this.renderBlock({ ...options, block: c }));
      }

      case 'input': {
        if (!block.input) return document.createElement('div');
        return MarkdownInputView.render(
          block.input,
          { state, onValueChange: onStateChange },
          classNames.input
        );
      }

      case 'accordion': {
        return MarkdownAccordionView.render(
          block,
          () => (block.defaultChildren || []).map(c => this.renderBlock({ ...options, block: c })),
          () => (block.children || []).map(c => this.renderBlock({ ...options, block: c })),
          classNames.accordion
        );
      }

      case 'conditional': {
        return MarkdownConditionalView.render(
          block,
          state,
          () => (block.children || []).map(c => this.renderBlock({ ...options, block: c })),
          () => (block.elseChildren || []).map(c => this.renderBlock({ ...options, block: c })),
          (blocks) => (blocks || []).map(c => this.renderBlock({ ...options, block: c })),
          onStateChange
        );
      }

      case 'loop': {
        const container = document.createElement('div');
        container.className = 'mdui-loop-container';
        const rawList = (block.loopDataset ? resolveVariablePath(state, block.loopDataset) : undefined) ?? (block.loopDataset ? state[block.loopDataset] : undefined);
        const list = Array.isArray(rawList) ? rawList : [];
        const alias = block.loopAlias || 'item';

        for (let idx = 0; idx < list.length; idx++) {
          const item = list[idx];
          const isObj = item !== null && typeof item === 'object' && !Array.isArray(item);
          const localState: Record<string, unknown> = {
            ...state,
            ...(isObj ? (item as Record<string, unknown>) : {}),
            [alias]: item
          };
          if (isObj) {
            for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
              localState[`${alias}.${k}`] = v;
            }
          }
          const count = list.length;
          const meta = {
            index: idx,
            index1: idx + 1,
            count,
            isFirst: idx === 0,
            isLast: idx === count - 1,
            isEven: idx % 2 === 0,
            isOdd: idx % 2 !== 0
          };
          localState['$loop'] = meta;
          for (const [mk, mv] of Object.entries(meta)) {
            localState[`loop-metadata.${mk}`] = mv;
            localState[`$loop.${mk}`] = mv;
            localState[`$${mk}`] = mv;
          }
          localState['$index'] = idx;
          localState['$count'] = count;

          if (block.children) {
            for (const child of block.children) {
              container.appendChild(this.renderBlock({
                ...options,
                state: localState,
                block: child
              }));
            }
          }
        }
        return container;
      }

      case 'footnote': {
        const fnDiv = document.createElement('div');
        const fnId = block.attributes?.id || block.id;
        fnDiv.className = `mdui-footnote ${(classNames as any).footnote || ''}`.trim();
        fnDiv.id = `fn-${fnId}`;

        const prefix = document.createElement('span');
        prefix.className = 'mdui-footnote-label';
        prefix.textContent = `[${fnId}]: `;
        fnDiv.appendChild(prefix);

        const contentSpan = document.createElement('span');
        contentSpan.className = 'mdui-footnote-content';
        if (block.spans && block.spans.length > 0) {
          contentSpan.appendChild(this.renderSpans(block.spans, state, actionHandler));
        } else if (block.rawText) {
          contentSpan.textContent = block.rawText;
        }
        fnDiv.appendChild(contentSpan);

        return fnDiv;
      }

      case 'group': {
        return this.renderGroup(options);
      }

      default: {
        const div = document.createElement('div');
        if (block.spans) {
          div.appendChild(this.renderSpans(block.spans, state, actionHandler));
        } else if (block.rawText) {
          div.textContent = block.rawText;
        }
        return div;
      }
    }
  }

  private static renderGroup(options: RenderBlockOptions): HTMLElement {
    const { block, state, onStateChange, onAction, registry, theme } = options;
    const group = block.group;
    const style = (group?.style || 'plain').toLowerCase();
    const classNames = theme?.classNames || {};

    // Check if namespaced custom style or custom renderer registered
    if (registry) {
      const customRenderer = registry.getRenderer(style);
      if (customRenderer) {
        const rendered = customRenderer({
          block,
          state,
          onStateChange,
          onAction: (e) => onAction(e.detail),
          renderChildren: () => (block.children || []).map(child => this.renderBlock({ ...options, block: child }))
        });
        if (typeof rendered === 'string') {
          const wrapper = document.createElement('div');
          wrapper.innerHTML = rendered;
          return wrapper;
        }
        return rendered;
      }
    }

    // Chart Archetypes
    if (MarkdownChartView.canHandle(style)) {
      return MarkdownChartView.render(block, {
        state,
        onStateChange,
        onAction,
        renderChildren: () => (block.children || []).map(child => this.renderBlock({ ...options, block: child }))
      });
    }

    // Carousel Archetype
    if (MarkdownCarouselView.canHandle(style) || group?.compoundStyles.includes('carousel')) {
      return MarkdownCarouselView.render(
        block,
        () => (block.children || []).map(child => this.renderBlock({ ...options, block: child })),
        (classNames as any)[style] || classNames.group
      );
    }

    // Skeleton shimmer container (standalone or compound)
    const isSkeletonStyle = style === 'skeleton' || group?.compoundStyles.includes('skeleton');
    const groupCondition = group?.condition || block.condition || (block.attributes as any)?.condition;
    if (isSkeletonStyle) {
      if (groupCondition) {
        try {
          const condStr = TemplateInterpolator.interpolate(groupCondition, state);
          const expr = MarkdownRuleExprParser.parse(condStr);
          const isReady = evaluateRuleExpr(expr, state);
          if (!isReady) {
            return MarkdownSkeletonView.render(block, theme?.classNames?.skeleton);
          }
        } catch {
          return MarkdownSkeletonView.render(block, theme?.classNames?.skeleton);
        }
      } else {
        return MarkdownSkeletonView.render(block, theme?.classNames?.skeleton);
      }
    }

    // Condition on regular group container
    if (groupCondition && !group?.compoundStyles?.includes('skeleton')) {
      try {
        const condStr = TemplateInterpolator.interpolate(groupCondition, state);
        const expr = MarkdownRuleExprParser.parse(condStr);
        const isVisible = evaluateRuleExpr(expr, state);
        if (!isVisible) {
          const hidden = document.createElement('div');
          hidden.style.display = 'none';
          return hidden;
        }
      } catch {
        // Continue
      }
    }

    const container = document.createElement('div');

    const lowerStyle = style.toLowerCase();
    let archetypeClass = 'mdui-plain';
    if (lowerStyle.includes('card') || lowerStyle === 'skeleton') {
      if (lowerStyle.includes('positive')) archetypeClass = 'mdui-card mdui-card-positive';
      else if (lowerStyle.includes('negative')) archetypeClass = 'mdui-card mdui-card-negative';
      else if (lowerStyle.includes('neutral')) archetypeClass = 'mdui-card mdui-card-neutral';
      else archetypeClass = 'mdui-card';
    } else if (lowerStyle === 'hero') {
      archetypeClass = 'mdui-hero mdui-bleed';
      container.setAttribute('data-layout-bleed', 'true');
    } else if (lowerStyle === 'grid') {
      archetypeClass = 'mdui-grid';
    } else if (lowerStyle === 'row') {
      archetypeClass = 'mdui-row';
    } else if (lowerStyle === 'flow') {
      archetypeClass = 'mdui-flow';
    } else if (lowerStyle === 'column') {
      archetypeClass = 'mdui-column';
    } else if (lowerStyle === 'auto') {
      archetypeClass = 'mdui-auto';
    } else if (lowerStyle === 'tableview' || lowerStyle === 'list') {
      archetypeClass = 'mdui-tableview';
    } else if (lowerStyle === 'spacer') {
      archetypeClass = 'mdui-spacer';
      const sizeVal = group?.attributes?.height || group?.attributes?.size || group?.attributes?.width || block.attributes?.height || block.attributes?.size;
      if (sizeVal) {
        const formatted = /^\d+$/.test(sizeVal) ? `${sizeVal}px` : sizeVal;
        container.style.flex = `0 0 ${formatted}`;
        container.style.height = formatted;
        container.style.minHeight = formatted;
      }
    }

    // Background image & contrast scrims (SYNTAX.md §Background Images & Contrast Scrims)
    const bgImg = group?.attributes?.['bg-image'] || block.attributes?.['bg-image'];
    if (bgImg) {
      const interpUrl = TemplateInterpolator.interpolate(bgImg, state);
      const scrim = group?.attributes?.['scrim'] || block.attributes?.['scrim'];
      const isCardOrHero = lowerStyle === 'hero' || lowerStyle.includes('card');
      const applyDarkScrim = scrim === 'dark' || (!scrim && isCardOrHero);
      const applyLightScrim = scrim === 'light';

      if (applyDarkScrim) {
        container.style.backgroundImage = `linear-gradient(rgba(10, 15, 30, 0.65), rgba(10, 15, 30, 0.75)), url('${interpUrl}')`;
        archetypeClass += ' mdui-has-bg-image mdui-scrim-dark';
      } else if (applyLightScrim) {
        container.style.backgroundImage = `linear-gradient(rgba(255, 255, 255, 0.75), rgba(255, 255, 255, 0.85)), url('${interpUrl}')`;
        archetypeClass += ' mdui-has-bg-image mdui-scrim-light';
      } else {
        container.style.backgroundImage = `url('${interpUrl}')`;
        archetypeClass += ' mdui-has-bg-image';
      }
      container.style.backgroundSize = 'cover';
      container.style.backgroundPosition = 'center';
      container.style.backgroundRepeat = 'no-repeat';
    }

    // Compound styles e.g. card+row, positiveCard+flow, card+flow, neutralCard+grid
    if (group && group.compoundStyles && group.compoundStyles.length > 1) {
      const lowerCompounds = group.compoundStyles.map(s => s.toLowerCase());

      // Base container archetype
      if (lowerCompounds.some(s => s.includes('card'))) {
        if (!archetypeClass.includes('mdui-card')) {
          archetypeClass = 'mdui-card';
        }
        if (lowerCompounds.some(s => s.includes('positive')) && !archetypeClass.includes('mdui-card-positive')) {
          archetypeClass += ' mdui-card-positive';
        }
        if (lowerCompounds.some(s => s.includes('negative')) && !archetypeClass.includes('mdui-card-negative')) {
          archetypeClass += ' mdui-card-negative';
        }
        if (lowerCompounds.some(s => s.includes('neutral')) && !archetypeClass.includes('mdui-card-neutral')) {
          archetypeClass += ' mdui-card-neutral';
        }
      }

      // Layout archetype
      if (lowerCompounds.includes('row') && !archetypeClass.includes('mdui-row')) archetypeClass += ' mdui-row';
      if (lowerCompounds.includes('flow') && !archetypeClass.includes('mdui-flow')) archetypeClass += ' mdui-flow';
      if (lowerCompounds.includes('grid') && !archetypeClass.includes('mdui-grid')) archetypeClass += ' mdui-grid';
      if (lowerCompounds.includes('column') && !archetypeClass.includes('mdui-column')) archetypeClass += ' mdui-column';
      if (lowerCompounds.includes('auto') && !archetypeClass.includes('mdui-auto')) archetypeClass += ' mdui-auto';
    }

    const customOverrideClass = (classNames as any)[style] || classNames.group || '';
    container.className = `${archetypeClass} ${customOverrideClass}`.trim();
    if (group?.id) {
      container.id = group.id;
      container.classList.add(group.id);
    }
    if (style && style !== 'plain') {
      container.setAttribute('data-style', style);
    }
    const customStyleAttr = group?.attributes?.style || block.attributes?.style;
    if (customStyleAttr) {
      container.setAttribute('data-custom-style', customStyleAttr);
      container.classList.add(customStyleAttr);
    }

    if (block.children) {
      for (const child of block.children) {
        container.appendChild(this.renderBlock({ ...options, block: child }));
      }
    }

    return container;
  }

  static renderSpans(
    spans: InlineSpan[] | undefined,
    state: Record<string, unknown>,
    actionHandler: ActionDispatchHandler
  ): DocumentFragment {
    const frag = document.createDocumentFragment();
    if (!spans || spans.length === 0) return frag;

    for (const span of spans) {
      switch (span.type) {
        case 'text':
          if (span.content.includes('\n')) {
            const parts = span.content.split('\n');
            parts.forEach((part, idx) => {
              if (idx > 0) frag.appendChild(document.createElement('br'));
              if (part) frag.appendChild(document.createTextNode(part));
            });
          } else {
            frag.appendChild(document.createTextNode(span.content));
          }
          break;

        case 'bold': {
          const strong = document.createElement('strong');
          if (span.children && span.children.length > 0) {
            strong.appendChild(this.renderSpans(span.children, state, actionHandler));
          } else if (span.content) {
            strong.textContent = span.content;
          }
          frag.appendChild(strong);
          break;
        }

        case 'italic': {
          const em = document.createElement('em');
          if (span.children && span.children.length > 0) {
            em.appendChild(this.renderSpans(span.children, state, actionHandler));
          } else if (span.content) {
            em.textContent = span.content;
          }
          frag.appendChild(em);
          break;
        }

        case 'boldItalic': {
          const strong = document.createElement('strong');
          const em = document.createElement('em');
          if (span.children && span.children.length > 0) {
            em.appendChild(this.renderSpans(span.children, state, actionHandler));
          } else if (span.content) {
            em.textContent = span.content;
          }
          strong.appendChild(em);
          frag.appendChild(strong);
          break;
        }

        case 'strike': {
          const del = document.createElement('del');
          if (span.children && span.children.length > 0) {
            del.appendChild(this.renderSpans(span.children, state, actionHandler));
          } else if (span.content) {
            del.textContent = span.content;
          }
          frag.appendChild(del);
          break;
        }

        case 'underline': {
          const u = document.createElement('u');
          if (span.children && span.children.length > 0) {
            u.appendChild(this.renderSpans(span.children, state, actionHandler));
          } else if (span.content) {
            u.textContent = span.content;
          }
          frag.appendChild(u);
          break;
        }

        case 'super': {
          const sup = document.createElement('sup');
          sup.textContent = span.content ? TemplateInterpolator.interpolate(span.content, state) : '';
          frag.appendChild(sup);
          break;
        }

        case 'sub': {
          const sub = document.createElement('sub');
          sub.textContent = span.content ? TemplateInterpolator.interpolate(span.content, state) : '';
          frag.appendChild(sub);
          break;
        }

        case 'code': {
          const code = document.createElement('code');
          code.className = 'mdui-inline-code';
          const text = span.content || '';
          if (text.includes('{{') && text.includes('}}')) {
            code.textContent = text.replace(/\{\{([^}]+)\}\}/g, (fullMatch, expr) => {
              const res = TemplateInterpolator.evaluateExpression(expr.trim(), state);
              return (res !== '' && res !== undefined && res !== null) ? res : fullMatch;
            });
          } else {
            code.textContent = text;
          }
          frag.appendChild(code);
          break;
        }

        case 'interpolation': {
          const interpolatedText = TemplateInterpolator.evaluateExpression(span.content, state);
          if (span.fontStyle || span.colorName || span.bgColor) {
            const spanEl = document.createElement('span');
            spanEl.className = 'mdui-custom-style';
            this.applySpanStyle(spanEl, span);
            spanEl.textContent = interpolatedText;
            frag.appendChild(spanEl);
          } else {
            frag.appendChild(document.createTextNode(interpolatedText));
          }
          break;
        }

        case 'customStyle': {
          const spanEl = document.createElement('span');
          spanEl.className = 'mdui-custom-style';
          this.applySpanStyle(spanEl, span);

          if (span.children && span.children.length > 0) {
            spanEl.appendChild(this.renderSpans(span.children, state, actionHandler));
          } else {
            spanEl.textContent = span.content;
          }

          frag.appendChild(spanEl);
          break;
        }

        case 'link': {
          if (span.action) {
            const btn = MarkdownActionView.renderButton(span.action, actionHandler);
            frag.appendChild(btn);
          } else {
            const a = document.createElement('a');
            const rawUrl = span.url || '';
            if (isSafeUrl(rawUrl)) {
              a.href = rawUrl;
            } else {
              a.href = '#';
              a.setAttribute('aria-disabled', 'true');
              a.addEventListener('click', (e) => e.preventDefault());
            }
            a.textContent = span.content;
            frag.appendChild(a);
          }
          break;
        }

        case 'footnoteRef': {
          const sup = document.createElement('sup');
          const a = document.createElement('a');
          a.href = `#fn-${span.content}`;
          a.textContent = `[${span.content}]`;
          sup.appendChild(a);
          frag.appendChild(sup);
          break;
        }
      }
    }

    return frag;
  }

  private static applySpanStyle(spanEl: HTMLElement, span: InlineSpan): void {
    if (span.fontStyle) {
      const tokens = span.fontStyle.split(/\s+/).filter(Boolean);
      for (const token of tokens) {
        const lower = token.toLowerCase();
        spanEl.classList.add(`mdui-font-${lower}`);
        if (lower === 'title') {
          spanEl.style.fontSize = '1.5rem';
          spanEl.style.fontWeight = '700';
        } else if (lower === 'headline') {
          spanEl.style.fontSize = '1.125rem';
          spanEl.style.fontWeight = '600';
        } else if (lower === 'subheadline') {
          spanEl.style.fontSize = '0.875rem';
        } else if (lower === 'footnote') {
          spanEl.style.fontSize = '0.8rem';
        } else if (lower === 'caption') {
          spanEl.style.fontSize = '0.75rem';
        } else if (lower === 'bold') {
          spanEl.style.fontWeight = '700';
        } else if (lower === 'semibold') {
          spanEl.style.fontWeight = '600';
        } else if (lower === 'italic') {
          spanEl.style.fontStyle = 'italic';
        }
      }
    }

    if (span.colorName && !span.colorName.startsWith('#')) {
      const token = span.colorName.toLowerCase();
      spanEl.style.color = `var(--mdui-color-${token}, ${span.colorName})`;
    }

    if (span.bgColor && !span.bgColor.startsWith('#')) {
      const token = span.bgColor.toLowerCase();
      spanEl.style.backgroundColor = `var(--mdui-color-${token}-bg, var(--mdui-color-${token}, ${span.bgColor}))`;
    }
  }

  private static copyToClipboardFallback(text: string): void {
    if (typeof document === 'undefined') return;
    const scrollY = window.scrollY || document.documentElement?.scrollTop || document.body?.scrollTop || 0;
    const scrollX = window.scrollX || document.documentElement?.scrollLeft || document.body?.scrollLeft || 0;
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.setAttribute('readonly', '');
    textArea.style.position = 'fixed';
    textArea.style.top = `${scrollY}px`;
    textArea.style.left = `${scrollX}px`;
    textArea.style.width = '1px';
    textArea.style.height = '1px';
    textArea.style.padding = '0';
    textArea.style.border = 'none';
    textArea.style.outline = 'none';
    textArea.style.background = 'transparent';
    textArea.style.opacity = '0.01';
    textArea.style.pointerEvents = 'none';
    document.body.appendChild(textArea);
    textArea.focus({ preventScroll: true });
    textArea.select();
    try {
      document.execCommand('copy');
    } catch {
      // Ignored
    }
    document.body.removeChild(textArea);
    if (typeof window !== 'undefined' && (window.scrollY !== scrollY || window.scrollX !== scrollX)) {
      window.scrollTo(scrollX, scrollY);
    }
  }
}
