// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from 'vitest';
import { MarkdownSAXParser } from '@a-mdui/core';
import { MarkdownBlockView, defaultTheme } from '../src/index.js';
import { MarkdownCarouselView } from '../src/components/MarkdownCarouselView.js';
describe('MarkdownCarouselView & Swipeable Carousel Layout', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
    });
    it('recognizes carousel style identifiers', () => {
        expect(MarkdownCarouselView.canHandle('carousel')).toBe(true);
        expect(MarkdownCarouselView.canHandle('planCarousel')).toBe(false);
        expect(MarkdownCarouselView.canHandle('card+carousel')).toBe(true);
        expect(MarkdownCarouselView.canHandle('carousel+flow')).toBe(true);
    });
    it('renders swipeable carousel with viewport, track, arrow buttons, and pagination dots', () => {
        const md = `
::: carousel
::: card
### Plan A
Free
:::
::: card
### Plan B
$20/mo
:::
::: card
### Plan C
$50/mo
:::
:::
    `.trim();
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(md);
        expect(blocks.length).toBe(1);
        const el = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: {},
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        expect(el.classList.contains('mdui-carousel')).toBe(true);
        const viewport = el.querySelector('.mdui-carousel-viewport');
        expect(viewport).not.toBeNull();
        const track = el.querySelector('.mdui-carousel-track');
        expect(track).not.toBeNull();
        const items = track?.querySelectorAll('.mdui-carousel-item');
        expect(items?.length).toBe(3);
        expect(items?.[0].textContent).toContain('Plan A');
        expect(items?.[1].textContent).toContain('Plan B');
        expect(items?.[2].textContent).toContain('Plan C');
        // Verify Prev & Next buttons
        const prevBtn = el.querySelector('.mdui-carousel-btn-prev');
        const nextBtn = el.querySelector('.mdui-carousel-btn-next');
        expect(prevBtn).not.toBeNull();
        expect(nextBtn).not.toBeNull();
        // Verify pagination dots
        const pagination = el.querySelector('.mdui-carousel-pagination');
        expect(pagination).not.toBeNull();
        const dots = pagination?.querySelectorAll('.mdui-carousel-dot');
        expect(dots?.length).toBe(3);
        expect(dots?.[0].classList.contains('mdui-active')).toBe(true);
    });
    it('navigates with next and prev buttons', () => {
        const md = `
::: carousel
::: card
### Card 1
:::
::: card
### Card 2
:::
:::
    `.trim();
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(md);
        const el = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: {},
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        document.body.appendChild(el);
        const track = el.querySelector('.mdui-carousel-track');
        let scrollByCalled = false;
        track.scrollBy = (options, y) => {
            scrollByCalled = true;
        };
        const nextBtn = el.querySelector('.mdui-carousel-btn-next');
        nextBtn.click();
        expect(scrollByCalled).toBe(true);
        scrollByCalled = false;
        const prevBtn = el.querySelector('.mdui-carousel-btn-prev');
        prevBtn.click();
        expect(scrollByCalled).toBe(true);
    });
    it('renders carousel in Showcase.mdui with 3 pricing tiers', () => {
        const md = `
::: carousel
::: card
### 🚀 Starter
**Free forever**
:::

::: card
### ⚡ Pro Enterprise
**$49 / month**
:::

::: card
### 🏢 Custom Cluster
**Contact Sales**
:::
:::
    `.trim();
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(md);
        const el = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: {},
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        expect(el.classList.contains('mdui-carousel')).toBe(true);
        const items = el.querySelectorAll('.mdui-carousel-item');
        expect(items.length).toBe(3);
        expect(items[0].textContent).toContain('Starter');
        expect(items[1].textContent).toContain('Pro Enterprise');
        expect(items[2].textContent).toContain('Custom Cluster');
    });
    it('renders markdown list items inside cards in carousel', () => {
        const md = `
::: carousel
::: card
### 🚀 Starter
**Free forever**

Essential features for individuals and small side projects:
- Up to 3 active projects
- Community Discord support
- 5 GB cloud storage

::: spacer
:::

!!! selectStarter
trigger: set:accountTier=standard
style: secondary
---
Select Plan
!!!
:::
:::
    `.trim();
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(md);
        const el = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: {},
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        const card = el.querySelector('.mdui-card');
        expect(card).not.toBeNull();
        const list = card.querySelector('.mdui-list');
        expect(list).not.toBeNull();
        const listItems = list.querySelectorAll('.mdui-list-item');
        expect(listItems.length).toBe(3);
        expect(listItems[0].textContent).toContain('Up to 3 active projects');
        expect(listItems[1].textContent).toContain('Community Discord support');
        expect(listItems[2].textContent).toContain('5 GB cloud storage');
    });
});
//# sourceMappingURL=carousel.test.js.map