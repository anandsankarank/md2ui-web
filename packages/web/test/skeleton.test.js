// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from 'vitest';
import { MarkdownSAXParser } from '@a-mdui/core';
import { MarkdownBlockView, defaultTheme } from '../src/index.js';
describe('Loading Shimmer & Skeleton Containers', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
    });
    it('renders standalone empty skeleton with placeholder bones', () => {
        const md = `
::: skeleton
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
        expect(el.classList.contains('mdui-skeleton')).toBe(true);
        expect(el.classList.contains('mdui-card')).toBe(true);
        expect(el.classList.contains('mdui-skeleton-card')).toBe(true);
        // Default bones: heading, paragraph, button
        const headingBone = el.querySelector('.mdui-shimmer-heading');
        expect(headingBone).not.toBeNull();
        const paragraphBone = el.querySelector('.mdui-shimmer-paragraph');
        expect(paragraphBone).not.toBeNull();
        const buttonBone = el.querySelector('.mdui-shimmer-button');
        expect(buttonBone).not.toBeNull();
    });
    it('redacts child blocks inside standalone skeleton container', () => {
        const md = `
::: skeleton
### Pending Edge Cluster
Allocating container compute node...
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
        expect(el.classList.contains('mdui-skeleton')).toBe(true);
        const headingBone = el.querySelector('.mdui-shimmer-heading.mdui-shimmer-h3');
        expect(headingBone).not.toBeNull();
        const paraBone = el.querySelector('.mdui-shimmer-paragraph');
        expect(paraBone).not.toBeNull();
        const lines = paraBone?.querySelectorAll('.mdui-shimmer-line');
        expect(lines && lines.length > 0).toBe(true);
    });
    it('handles compound card+skeleton with toggle condition', () => {
        const md = `
::: card+skeleton if:!isLoading
### 📦 Order #MD-9042
Shipped via FedEx Express Priority. Tracking updates are streamed in real time.

- **Carrier**: FedEx Priority Overnight
- **Status**: Out for Delivery
- **Destination**: San Francisco, CA

[Track Package](action:trackOrder){primary}
:::
    `.trim();
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(md);
        expect(blocks.length).toBe(1);
        // 1. Loading state (isLoading = true -> !isLoading = false)
        const elLoading = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: { isLoading: true },
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        expect(elLoading.classList.contains('mdui-skeleton')).toBe(true);
        expect(elLoading.classList.contains('mdui-card')).toBe(true);
        // Redacted child bones
        expect(elLoading.querySelector('.mdui-shimmer-heading')).not.toBeNull();
        expect(elLoading.querySelector('.mdui-shimmer-paragraph')).not.toBeNull();
        expect(elLoading.querySelector('.mdui-shimmer-list')).not.toBeNull();
        expect(elLoading.querySelectorAll('.mdui-shimmer-list-item').length).toBe(3);
        expect(elLoading.querySelector('.mdui-shimmer-button')).not.toBeNull();
        // 2. Live state (isLoading = false -> !isLoading = true)
        const elReady = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: { isLoading: false },
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        expect(elReady.classList.contains('mdui-skeleton')).toBe(false);
        expect(elReady.classList.contains('mdui-card')).toBe(true);
        expect(elReady.textContent).toContain('Order #MD-9042');
        expect(elReady.textContent).toContain('Shipped via FedEx');
        const trackBtn = elReady.querySelector('.mdui-action-btn');
        expect(trackBtn).not.toBeNull();
        expect(trackBtn?.textContent).toContain('Track Package');
    });
    it('renders multiple skeleton cards inside a row', () => {
        const md = `
::: row
::: skeleton
### Pending Edge Cluster
Allocating container compute node...
:::

::: skeleton
### Analytics Worker
Synchronizing metric pipeline...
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
        expect(el.classList.contains('mdui-row')).toBe(true);
        const skeletons = el.querySelectorAll('.mdui-skeleton');
        expect(skeletons.length).toBe(2);
        expect(skeletons[0].querySelector('.mdui-shimmer-heading')).not.toBeNull();
        expect(skeletons[1].querySelector('.mdui-shimmer-heading')).not.toBeNull();
    });
});
//# sourceMappingURL=skeleton.test.js.map