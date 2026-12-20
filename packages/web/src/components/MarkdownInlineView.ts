import { InlineSpan, MarkdownInlineHandler, TemplateInterpolator } from '@a-mdui/core';

export class MarkdownInlineView {
  static renderSpans(
    spans: InlineSpan[] | undefined,
    state: Record<string, unknown> = {}
  ): DocumentFragment {
    const frag = document.createDocumentFragment();
    if (!spans || spans.length === 0) return frag;

    for (const span of spans) {
      switch (span.type) {
        case 'text':
          frag.appendChild(document.createTextNode(span.content));
          break;

        case 'bold': {
          const strong = document.createElement('strong');
          if (span.children && span.children.length > 0) {
            strong.appendChild(this.renderSpans(span.children, state));
          } else if (span.content) {
            strong.textContent = span.content;
          }
          frag.appendChild(strong);
          break;
        }

        case 'italic': {
          const em = document.createElement('em');
          if (span.children && span.children.length > 0) {
            em.appendChild(this.renderSpans(span.children, state));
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
            em.appendChild(this.renderSpans(span.children, state));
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
            del.appendChild(this.renderSpans(span.children, state));
          } else if (span.content) {
            del.textContent = span.content;
          }
          frag.appendChild(del);
          break;
        }

        case 'underline': {
          const u = document.createElement('u');
          if (span.children && span.children.length > 0) {
            u.appendChild(this.renderSpans(span.children, state));
          } else if (span.content) {
            u.textContent = span.content;
          }
          frag.appendChild(u);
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
            spanEl.appendChild(this.renderSpans(span.children, state));
          } else if (span.content) {
            spanEl.textContent = span.content;
          }

          frag.appendChild(spanEl);
          break;
        }

        default:
          if (span.content) {
            frag.appendChild(document.createTextNode(span.content));
          }
          break;
      }
    }

    return frag;
  }

  static renderMarkdownText(
    text: string | undefined,
    state: Record<string, unknown> = {}
  ): DocumentFragment {
    if (!text) return document.createDocumentFragment();
    const spans = MarkdownInlineHandler.parse(text);
    return this.renderSpans(spans, state);
  }

  static applySpanStyle(spanEl: HTMLElement, span: InlineSpan): void {
    if (span.fontStyle) {
      const tokens = span.fontStyle.split(/\s+/).filter(Boolean);
      for (const token of tokens) {
        const lower = token.toLowerCase();
        spanEl.classList.add(`mdui-font-${lower}`);
        switch (lower) {
          case 'largetitle':
            spanEl.style.fontSize = 'var(--mdui-font-size-largetitle, 2rem)';
            spanEl.style.fontWeight = 'var(--mdui-font-weight-bold, 700)';
            break;
          case 'title':
            spanEl.style.fontSize = 'var(--mdui-font-size-title, 1.5rem)';
            spanEl.style.fontWeight = 'var(--mdui-font-weight-bold, 700)';
            break;
          case 'title2':
            spanEl.style.fontSize = 'var(--mdui-font-size-title2, 1.25rem)';
            spanEl.style.fontWeight = 'var(--mdui-font-weight-semibold, 600)';
            break;
          case 'title3':
            spanEl.style.fontSize = 'var(--mdui-font-size-title3, 1.125rem)';
            spanEl.style.fontWeight = 'var(--mdui-font-weight-semibold, 600)';
            break;
          case 'headline':
            spanEl.style.fontSize = 'var(--mdui-font-size-headline, 1.125rem)';
            spanEl.style.fontWeight = 'var(--mdui-font-weight-semibold, 600)';
            break;
          case 'subheadline':
            spanEl.style.fontSize = 'var(--mdui-font-size-subheadline, 0.875rem)';
            spanEl.style.fontWeight = 'var(--mdui-font-weight-medium, 500)';
            break;
          case 'body':
            spanEl.style.fontSize = 'var(--mdui-font-size-body, 1rem)';
            break;
          case 'callout':
            spanEl.style.fontSize = 'var(--mdui-font-size-callout, 0.9375rem)';
            break;
          case 'footnote':
            spanEl.style.fontSize = 'var(--mdui-font-size-footnote, 0.8rem)';
            break;
          case 'caption':
            spanEl.style.fontSize = 'var(--mdui-font-size-caption, 0.75rem)';
            break;
          case 'caption2':
            spanEl.style.fontSize = 'var(--mdui-font-size-caption2, 0.6875rem)';
            break;
          case 'bold':
            spanEl.style.fontWeight = 'var(--mdui-font-weight-bold, 700)';
            break;
          case 'semibold':
            spanEl.style.fontWeight = 'var(--mdui-font-weight-semibold, 600)';
            break;
          case 'medium':
            spanEl.style.fontWeight = 'var(--mdui-font-weight-medium, 500)';
            break;
          case 'light':
            spanEl.style.fontWeight = '300';
            break;
          case 'italic':
            spanEl.style.fontStyle = 'italic';
            break;
          case 'underline':
            spanEl.style.textDecoration = 'underline';
            break;
          case 'strikethrough':
          case 'strike':
            spanEl.style.textDecoration = 'line-through';
            break;
          case 'monospaced':
          case 'monospace':
          case 'code':
            spanEl.style.fontFamily = 'var(--mdui-font-mono, monospace)';
            break;
        }
      }
    }

    if (span.colorName && /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(span.colorName)) {
      const token = span.colorName.toLowerCase();
      spanEl.style.color = `var(--mdui-color-${token}, ${span.colorName})`;
    }

    if (span.bgColor && /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(span.bgColor)) {
      const token = span.bgColor.toLowerCase();
      spanEl.style.backgroundColor = `var(--mdui-color-${token}-bg, var(--mdui-color-${token}, ${span.bgColor}))`;
    }
  }
}
