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

export class MarkdownMediaView {
  static render(block: ParsedBlock, customClass?: string): HTMLElement {
    const mediaType = block.mediaType || 'image';
    const url = block.mediaUrl || '';
    const alt = block.altText || '';
    const attrs = block.attributes || {};

    if (mediaType === 'video') {
      const video = document.createElement('video');
      video.className = `mdui-video ${customClass || ''}`.trim();
      video.src = url;
      video.controls = attrs.controls !== 'false';
      if (attrs.poster) video.poster = attrs.poster;
      if (attrs.autoplay === 'true') video.autoplay = true;
      if (attrs.loop === 'true') video.loop = true;
      if (attrs.muted === 'true') video.muted = true;
      const ratio = attrs.aspectRatio || attrs.ratio;
      if (ratio) {
        video.style.aspectRatio = ratio.replace(':', '/');
      }
      video.style.maxWidth = '100%';
      video.style.borderRadius = 'var(--mdui-radius-card, 12px)';
      return video;
    }

    if (mediaType === 'audio') {
      const audioTitle = attrs.title || (alt && alt !== 'Audio' ? alt : '');
      const artist = attrs.artist || '';
      const duration = attrs.duration || '';

      if (attrs.poster || artist || audioTitle || duration) {
        const card = document.createElement('div');
        card.className = `mdui-audio-card ${customClass || ''}`.trim();

        if (attrs.poster) {
          const artwork = document.createElement('img');
          artwork.className = 'mdui-audio-artwork';
          artwork.src = attrs.poster;
          artwork.alt = audioTitle || 'Audio artwork';
          artwork.loading = 'lazy';
          card.appendChild(artwork);
        }

        const info = document.createElement('div');
        info.className = 'mdui-audio-content';

        const headerRow = document.createElement('div');
        headerRow.className = 'mdui-audio-header';

        if (audioTitle) {
          const titleEl = document.createElement('div');
          titleEl.className = 'mdui-audio-title';
          titleEl.textContent = audioTitle;
          headerRow.appendChild(titleEl);
        }

        if (duration) {
          const durBadge = document.createElement('span');
          durBadge.className = 'mdui-audio-duration';
          durBadge.textContent = duration;
          headerRow.appendChild(durBadge);
        }

        info.appendChild(headerRow);

        if (artist) {
          const artistEl = document.createElement('div');
          artistEl.className = 'mdui-audio-artist';
          artistEl.textContent = artist;
          info.appendChild(artistEl);
        }

        const audio = document.createElement('audio');
        audio.className = 'mdui-audio-element';
        audio.src = url;
        audio.controls = true;
        if (attrs.autoplay === 'true') audio.autoplay = true;
        if (attrs.loop === 'true') audio.loop = true;
        info.appendChild(audio);

        card.appendChild(info);
        return card;
      }

      const audio = document.createElement('audio');
      audio.className = `mdui-audio ${customClass || ''}`.trim();
      audio.src = url;
      audio.controls = true;
      audio.style.width = '100%';
      if (attrs.autoplay === 'true') audio.autoplay = true;
      if (attrs.loop === 'true') audio.loop = true;
      return audio;
    }

    if (mediaType === 'embed') {
      const iframe = document.createElement('iframe');
      iframe.className = `mdui-embed ${customClass || ''}`.trim();

      let embedUrl = url;
      const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/);
      if (ytMatch) {
        embedUrl = `https://www.youtube.com/embed/${ytMatch[1]}`;
      }
      const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
      if (vimeoMatch) {
        embedUrl = `https://player.vimeo.com/video/${vimeoMatch[1]}`;
      }

      iframe.src = embedUrl;
      iframe.style.width = '100%';
      iframe.style.border = 'none';
      iframe.style.borderRadius = 'var(--mdui-radius-card, 12px)';
      const embedRatio = attrs.aspectRatio || attrs.ratio;
      if (embedRatio) {
        iframe.style.aspectRatio = embedRatio.replace(':', '/');
      } else {
        iframe.style.aspectRatio = '16 / 9';
      }
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      iframe.allowFullscreen = true;
      return iframe;
    }

    // Default image
    const img = document.createElement('img');
    const shape = attrs.style || attrs.shape || 'rounded';
    img.className = `mdui-image mdui-image-${shape} ${customClass || ''}`.trim();
    img.src = url;
    img.alt = alt || 'Image';
    img.loading = 'lazy';

    // Shape / border-radius
    if (shape === 'circle') {
      img.style.borderRadius = '50%';
      img.style.objectFit = (attrs.objectFit || attrs.fit || 'cover') as string;
      img.style.aspectRatio = '1 / 1';
      img.style.flexShrink = '0';
    } else if (shape === 'square') {
      img.style.borderRadius = '0';
      img.style.objectFit = (attrs.objectFit || attrs.fit || 'cover') as string;
      img.style.aspectRatio = '1 / 1';
      img.style.flexShrink = '0';
    } else if (shape === 'original') {
      img.style.borderRadius = '0';
      img.style.objectFit = (attrs.objectFit || attrs.fit || 'contain') as string;
    } else {
      img.style.borderRadius = 'var(--mdui-radius-card, 12px)';
      img.style.objectFit = (attrs.objectFit || attrs.fit || 'cover') as string;
    }

    // Size / Width / Height
    if (attrs.size) {
      if (attrs.size.includes('x')) {
        const [w, h] = attrs.size.split('x');
        img.style.width = `${w}px`;
        img.style.height = `${h}px`;
      } else {
        const s = /^\d+$/.test(attrs.size) ? `${attrs.size}px` : attrs.size;
        img.style.width = s;
        img.style.height = s;
      }
      img.style.maxWidth = '100%';
    } else {
      if (attrs.width) {
        const w = attrs.width.endsWith('%') || attrs.width.endsWith('px') || attrs.width.endsWith('rem')
          ? attrs.width
          : `${attrs.width}px`;
        img.style.width = w;
        if ((shape === 'circle' || shape === 'square') && !attrs.height) {
          img.style.height = w;
        }
      }
      if (attrs.height) {
        const h = attrs.height.endsWith('px') || attrs.height.endsWith('rem')
          ? attrs.height
          : `${attrs.height}px`;
        img.style.height = h;
      }
      if (!attrs.width && !attrs.height) {
        img.style.maxWidth = '100%';
        img.style.height = 'auto';
      }
    }

    if (attrs.size || attrs.width || attrs.height) {
      img.style.flexShrink = '0';
    }

    if (attrs.bleed === 'true') {
      img.classList.add('mdui-bleed');
    }

    return img;
  }
}
