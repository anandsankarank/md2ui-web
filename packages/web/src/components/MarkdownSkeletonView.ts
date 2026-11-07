import { ParsedBlock } from '@a-mdui/core';

export class MarkdownSkeletonView {
  /**
   * Renders a skeleton container with redacted shimmering child bones
   * or a realistic placeholder skeleton if no children are provided.
   */
  static render(blockOrClass?: ParsedBlock | string, customClass?: string): HTMLElement {
    let block: ParsedBlock | undefined;
    let cls = '';

    if (typeof blockOrClass === 'string') {
      cls = blockOrClass;
    } else if (blockOrClass) {
      block = blockOrClass;
      cls = customClass || '';
    }

    const container = document.createElement('div');

    // Archetype and layout classes
    const classes = ['mdui-card', 'mdui-skeleton', 'mdui-skeleton-card'];
    if (block?.group?.style === 'row' || block?.group?.compoundStyles?.includes('row')) {
      classes.push('mdui-row');
    }
    if (block?.group?.compoundStyles?.includes('positive')) {
      classes.push('mdui-card-positive');
    } else if (block?.group?.compoundStyles?.includes('negative')) {
      classes.push('mdui-card-negative');
    } else if (block?.group?.compoundStyles?.includes('neutral')) {
      classes.push('mdui-card-neutral');
    }
    if (cls) {
      classes.push(cls);
    }
    container.className = classes.join(' ').trim();

    // If block has children, redact each child element
    if (block && block.children && block.children.length > 0) {
      for (const child of block.children) {
        container.appendChild(this.redactChild(child));
      }
    } else {
      // Default placeholder skeleton bones
      container.appendChild(this.createHeadingBone(3, 30));
      container.appendChild(this.createParagraphBone(100, 2));
      container.appendChild(this.createButtonBone(130));
    }

    return container;
  }

  static redactChild(block: ParsedBlock): HTMLElement {
    switch (block.kind) {
      case 'heading': {
        const level = Math.min(Math.max(block.level || 1, 1), 6);
        const textLen = this.getTextLength(block);
        return this.createHeadingBone(level, textLen);
      }

      case 'action': {
        const textLen = block.action?.label?.length || this.getTextLength(block) || 12;
        return this.createButtonBone(Math.max(100, Math.min(220, textLen * 9 + 40)));
      }

      case 'paragraph': {
        // If paragraph contains an action button
        if (block.spans && block.spans.some(s => s.action)) {
          const actionSpan = block.spans.find(s => s.action);
          const labelLen = actionSpan?.action?.label?.length || 12;
          return this.createButtonBone(Math.max(100, Math.min(220, labelLen * 9 + 40)));
        }
        const textLen = this.getTextLength(block);
        const numLines = textLen < 45 ? 1 : textLen < 110 ? 2 : 3;
        return this.createParagraphBone(textLen, numLines);
      }

      case 'list': {
        const listWrapper = document.createElement('div');
        listWrapper.className = 'mdui-shimmer-list';
        const items = block.children && block.children.length > 0 ? block.children : [1, 2, 3];
        for (const item of items) {
          const itemEl = document.createElement('div');
          itemEl.className = 'mdui-shimmer-list-item';

          const bullet = document.createElement('div');
          bullet.className = 'mdui-shimmer-bone mdui-shimmer-bullet';

          const line = document.createElement('div');
          line.className = 'mdui-shimmer-bone mdui-shimmer-line';
          const len = typeof item === 'object' ? this.getTextLength(item) : 35;
          line.style.width = len > 50 ? '85%' : `${Math.max(35, Math.min(80, len * 1.8))}%`;

          itemEl.appendChild(bullet);
          itemEl.appendChild(line);
          listWrapper.appendChild(itemEl);
        }
        return listWrapper;
      }

      case 'metric': {
        const metric = document.createElement('div');
        metric.className = 'mdui-shimmer-metric';
        const num = document.createElement('div');
        num.className = 'mdui-shimmer-bone mdui-shimmer-metric-numeral';
        const lbl = document.createElement('div');
        lbl.className = 'mdui-shimmer-bone mdui-shimmer-metric-label';
        metric.appendChild(num);
        metric.appendChild(lbl);
        return metric;
      }

      case 'image': {
        const media = document.createElement('div');
        media.className = 'mdui-shimmer-bone mdui-shimmer-media';
        return media;
      }

      case 'input': {
        const input = document.createElement('div');
        input.className = 'mdui-shimmer-bone mdui-shimmer-input';
        return input;
      }

      case 'blockquote': {
        const bq = document.createElement('div');
        bq.className = 'mdui-shimmer-blockquote';
        bq.appendChild(this.createParagraphBone(this.getTextLength(block), 2));
        return bq;
      }

      case 'codeBlock': {
        const code = document.createElement('div');
        code.className = 'mdui-shimmer-bone mdui-shimmer-code';
        return code;
      }

      case 'group': {
        const grp = document.createElement('div');
        if (block.group?.style === 'row' || block.group?.compoundStyles?.includes('row')) {
          grp.className = 'mdui-row';
        } else if (block.group?.compoundStyles?.includes('grid')) {
          grp.className = 'mdui-grid';
        } else {
          grp.className = 'mdui-column';
        }
        if (block.children && block.children.length > 0) {
          for (const c of block.children) {
            grp.appendChild(this.redactChild(c));
          }
        }
        return grp;
      }

      default: {
        const line = document.createElement('div');
        line.className = 'mdui-shimmer-bone mdui-shimmer-line';
        line.style.width = '70%';
        return line;
      }
    }
  }

  private static createHeadingBone(level: number, textLen: number): HTMLElement {
    const bone = document.createElement('div');
    bone.className = `mdui-shimmer-bone mdui-shimmer-heading mdui-shimmer-h${level}`;
    let width = '55%';
    if (textLen < 15) width = '35%';
    else if (textLen < 25) width = '48%';
    else if (textLen < 45) width = '65%';
    else width = '80%';
    bone.style.width = width;
    return bone;
  }

  private static createParagraphBone(textLen: number, lines: number): HTMLElement {
    const p = document.createElement('div');
    p.className = 'mdui-shimmer-paragraph';
    for (let i = 0; i < lines; i++) {
      const line = document.createElement('div');
      line.className = 'mdui-shimmer-bone mdui-shimmer-line';
      if (lines === 1) {
        line.style.width = `${Math.max(45, Math.min(95, textLen * 1.8))}%`;
      } else if (i === lines - 1) {
        line.style.width = '60%';
      } else {
        line.style.width = '100%';
      }
      p.appendChild(line);
    }
    return p;
  }

  private static createButtonBone(widthPx: number): HTMLElement {
    const btn = document.createElement('div');
    btn.className = 'mdui-shimmer-bone mdui-shimmer-button';
    btn.style.width = `${widthPx}px`;
    return btn;
  }

  private static getTextLength(block: ParsedBlock): number {
    if (block.rawText) return block.rawText.length;
    if (block.spans && block.spans.length > 0) {
      return block.spans.reduce((sum, s) => sum + (s.content ? s.content.length : 0), 0);
    }
    return 30;
  }
}

export { MarkdownMediaView } from './MarkdownMediaView.js';
