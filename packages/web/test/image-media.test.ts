// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { MarkdownSAXParser } from '@a-mdui/core';
import { MarkdownBlockView } from '../src/components/MarkdownBlockView.js';
import { defaultTheme } from '../src/styles/themes.js';

describe('SYNTAX.md §Images & Media Specification Tests', () => {
  const parser = new MarkdownSAXParser();

  it('SYNTAX.md: Parses image with style:circle and size:56 attributes', () => {
    const md = '![Jane](https://picsum.photos/seed/jane-profile/200/200){style:circle size:56}';
    const blocks = parser.parseToBlocks(md);

    expect(blocks.length).toBe(1);
    expect(blocks[0].kind).toBe('image');
    expect(blocks[0].altText).toBe('Jane');
    expect(blocks[0].mediaUrl).toBe('https://picsum.photos/seed/jane-profile/200/200');
    expect(blocks[0].attributes?.style).toBe('circle');
    expect(blocks[0].attributes?.size).toBe('56');

    const el = MarkdownBlockView.renderBlock({
      block: blocks[0],
      state: {},
      onStateChange: () => {},
      onAction: () => {},
      theme: defaultTheme
    });

    expect(el.tagName.toLowerCase()).toBe('img');
    const img = el as HTMLImageElement;
    expect(img.src).toContain('https://picsum.photos/seed/jane-profile/200/200');
    expect(img.alt).toBe('Jane');
    expect(img.classList.contains('mdui-image')).toBe(true);
    expect(img.classList.contains('mdui-image-circle')).toBe(true);
    expect(img.style.borderRadius).toBe('50%');
    expect(img.style.width).toBe('56px');
    expect(img.style.height).toBe('56px');
    expect(img.style.aspectRatio).toBe('1 / 1');
  });

  it('SYNTAX.md: Parses image with size WxH, width %, and bleed', () => {
    const md = `
![Banner](https://example.com/banner.jpg){style:rounded size:600x200}
![Wide](https://example.com/banner.jpg){style:rounded width:50%}
![Bleed](https://example.com/photo.jpg){style:original bleed:true}
    `.trim();

    const blocks = parser.parseToBlocks(md);
    expect(blocks.length).toBe(3);

    // Banner: size 600x200
    expect(blocks[0].attributes?.size).toBe('600x200');
    const el0 = MarkdownBlockView.renderBlock({
      block: blocks[0],
      state: {},
      onStateChange: () => {},
      onAction: () => {},
      theme: defaultTheme
    }) as HTMLImageElement;
    expect(el0.style.width).toBe('600px');
    expect(el0.style.height).toBe('200px');

    // Wide: width 50%
    expect(blocks[1].attributes?.width).toBe('50%');
    const el1 = MarkdownBlockView.renderBlock({
      block: blocks[1],
      state: {},
      onStateChange: () => {},
      onAction: () => {},
      theme: defaultTheme
    }) as HTMLImageElement;
    expect(el1.style.width).toBe('50%');

    // Bleed: bleed:true
    expect(blocks[2].attributes?.bleed).toBe('true');
    const el2 = MarkdownBlockView.renderBlock({
      block: blocks[2],
      state: {},
      onStateChange: () => {},
      onAction: () => {},
      theme: defaultTheme
    }) as HTMLImageElement;
    expect(el2.classList.contains('mdui-bleed')).toBe(true);
  });

  it('SYNTAX.md: Parses extended video tag with poster, ratio, and controls', () => {
    const md = '![video: "Keynote"](https://example.com/demo.mp4){poster:"https://example.com/thumb.jpg" ratio:16/9 controls}';
    const blocks = parser.parseToBlocks(md);

    expect(blocks.length).toBe(1);
    expect(blocks[0].kind).toBe('media');
    expect(blocks[0].mediaType).toBe('video');
    expect(blocks[0].altText).toBe('Keynote');
    expect(blocks[0].attributes?.poster).toBe('https://example.com/thumb.jpg');
    expect(blocks[0].attributes?.ratio).toBe('16/9');

    const el = MarkdownBlockView.renderBlock({
      block: blocks[0],
      state: {},
      onStateChange: () => {},
      onAction: () => {},
      theme: defaultTheme
    }) as HTMLVideoElement;

    expect(el.tagName.toLowerCase()).toBe('video');
    expect(el.poster).toBe('https://example.com/thumb.jpg');
    expect(el.controls).toBe(true);
    expect(el.style.aspectRatio).toBe('16 / 9');
  });

  it('SYNTAX.md: Parses extended audio tag with artwork and artist card', () => {
    const md = '![audio: "Podcast 1"](https://example.com/pod.mp3){artist:"Host" poster:"https://example.com/art.jpg"}';
    const blocks = parser.parseToBlocks(md);

    expect(blocks.length).toBe(1);
    expect(blocks[0].kind).toBe('media');
    expect(blocks[0].mediaType).toBe('audio');
    expect(blocks[0].altText).toBe('Podcast 1');
    expect(blocks[0].attributes?.artist).toBe('Host');

    const el = MarkdownBlockView.renderBlock({
      block: blocks[0],
      state: {},
      onStateChange: () => {},
      onAction: () => {},
      theme: defaultTheme
    });

    expect(el.classList.contains('mdui-audio-card')).toBe(true);
    expect(el.querySelector('.mdui-audio-title')?.textContent).toBe('Podcast 1');
    expect(el.querySelector('.mdui-audio-artist')?.textContent).toBe('Host');
    expect((el.querySelector('.mdui-audio-artwork') as HTMLImageElement)?.src).toBe('https://example.com/art.jpg');
    expect(el.querySelector('audio')).not.toBeNull();
  });

  it('Security: Sanitizes dangerous javascript: links and poster URLs', () => {
    // 1. Link with uppercase or lowercase javascript:
    const linkMd = 'Click [here](JAVASCRIPT:alert(1)) to view';
    const linkBlocks = parser.parseToBlocks(linkMd);
    const linkEl = MarkdownBlockView.renderBlock({
      block: linkBlocks[0],
      state: {},
      onStateChange: () => {},
      onAction: () => {},
      theme: defaultTheme
    });
    const anchor = linkEl.querySelector('a') as HTMLAnchorElement;
    expect(anchor).not.toBeNull();
    expect(anchor.getAttribute('href')).toBe('#');
    expect(anchor.getAttribute('aria-disabled')).toBe('true');

    // 2. Video with unsafe javascript: poster
    const videoMd = '![video: "Exploit"](https://example.com/video.mp4){poster:"javascript:alert(1)"}';
    const videoBlocks = parser.parseToBlocks(videoMd);
    const videoEl = MarkdownBlockView.renderBlock({
      block: videoBlocks[0],
      state: {},
      onStateChange: () => {},
      onAction: () => {},
      theme: defaultTheme
    }) as HTMLVideoElement;
    expect(videoEl.getAttribute('poster')).toBeNull();

    // 3. Audio with unsafe data:text/html poster
    const audioMd = '![audio: "Podcast"](https://example.com/pod.mp3){poster:"data:text/html,<script>alert(1)</script>"}';
    const audioBlocks = parser.parseToBlocks(audioMd);
    const audioEl = MarkdownBlockView.renderBlock({
      block: audioBlocks[0],
      state: {},
      onStateChange: () => {},
      onAction: () => {},
      theme: defaultTheme
    });
    expect(audioEl.querySelector('.mdui-audio-artwork')).toBeNull();
  });
});
