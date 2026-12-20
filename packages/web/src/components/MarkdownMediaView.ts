import { ParsedBlock } from '@a-mdui/core';

function isSafeMediaUrl(targetUrl: string, allowRasterDataUri: boolean = true): boolean {
  if (!targetUrl) return false;
  const cleaned = targetUrl.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!cleaned) return false;
  if (
    (cleaned.startsWith('/') && !cleaned.startsWith('//')) ||
    cleaned.startsWith('./') ||
    cleaned.startsWith('../')
  ) {
    return true;
  }
  if (allowRasterDataUri && /^data:image\/(png|jpeg|jpg|gif|webp|avif);base64,/i.test(cleaned)) {
    return true;
  }
  try {
    const parsed = new URL(cleaned);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'blob:';
  } catch {
    return !cleaned.includes(':');
  }
}

function isSafeEmbedUrl(targetUrl: string): boolean {
  if (!targetUrl) return false;
  const cleaned = targetUrl.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:') return true;
    if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export class MarkdownMediaView {
  static render(block: ParsedBlock, customClass?: string): HTMLElement {
    const mediaType = block.mediaType || 'image';
    const rawUrl = block.mediaUrl || '';
    const url = mediaType === 'embed'
      ? (isSafeEmbedUrl(rawUrl) ? rawUrl : '')
      : (isSafeMediaUrl(rawUrl, mediaType === 'image') ? rawUrl : '');
    const alt = block.altText || '';
    const attrs = block.attributes || {};

    if (mediaType === 'video') {
      const video = document.createElement('video');
      video.className = `mdui-video ${customClass || ''}`.trim();
      video.src = url;
      video.controls = attrs.controls !== 'false';
      if (attrs.poster && isSafeMediaUrl(attrs.poster)) video.poster = attrs.poster;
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

        const safePoster = attrs.poster && isSafeMediaUrl(attrs.poster) ? attrs.poster : '';
        if (safePoster) {
          const artwork = document.createElement('img');
          artwork.className = 'mdui-audio-artwork';
          artwork.src = safePoster;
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
      iframe.sandbox = 'allow-scripts allow-forms allow-popups';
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
