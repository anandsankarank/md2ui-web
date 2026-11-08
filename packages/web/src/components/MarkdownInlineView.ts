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

    if (span.colorName) {
      if (span.colorName.startsWith('#')) {
        spanEl.style.color = span.colorName;
      } else {
        spanEl.style.color = `var(--mdui-color-${span.colorName.toLowerCase()}, ${span.colorName})`;
      }
    }

    if (span.bgColor) {
      if (span.bgColor.startsWith('#')) {
        spanEl.style.backgroundColor = span.bgColor;
      } else {
        spanEl.style.backgroundColor = `var(--mdui-color-${span.bgColor.toLowerCase()}, ${span.bgColor})`;
      }
    }
  }
}
