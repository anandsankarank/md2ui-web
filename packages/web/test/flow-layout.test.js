// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { MarkdownSAXParser } from '@a-mdui/core';
import { MarkdownBlockView } from '../src/components/MarkdownBlockView.js';
import { defaultTheme } from '../src/styles/themes.js';
describe('SYNTAX.md §Flow Layout Specification Tests', () => {
    const parser = new MarkdownSAXParser();
    it('SYNTAX.md: Renders ::: flow with .mdui-flow and chip cards', () => {
        const md = `
::: neutralCard
::: flow
::: card
SwiftUI
:::
::: card
MarkdownUI
:::
::: card
iOS 17+
:::
:::
:::
    `.trim();
        const blocks = parser.parseToBlocks(md);
        expect(blocks.length).toBe(1);
        const outerEl = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: {},
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        expect(outerEl.classList.contains('mdui-card')).toBe(true);
        expect(outerEl.classList.contains('mdui-card-neutral')).toBe(true);
        const flowEl = outerEl.querySelector('.mdui-flow');
        expect(flowEl).not.toBeNull();
        const chipCards = flowEl?.querySelectorAll('.mdui-card');
        expect(chipCards?.length).toBe(3);
        expect(chipCards?.[0].textContent).toContain('SwiftUI');
        expect(chipCards?.[1].textContent).toContain('MarkdownUI');
        expect(chipCards?.[2].textContent).toContain('iOS 17+');
    });
    it('SYNTAX.md: Supports style: flow in group header attributes', () => {
        const md = `
::: tagCloud
style: flow
---
::: t1
style: card
---
Design System
:::
::: t2
style: card
---
Declarative
:::
:::
    `.trim();
        const blocks = parser.parseToBlocks(md);
        expect(blocks.length).toBe(1);
        const el = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: {},
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        expect(el.classList.contains('mdui-flow')).toBe(true);
        expect(el.id).toBe('tagCloud');
        expect(el.querySelectorAll('.mdui-card').length).toBe(2);
    });
    it('SYNTAX.md: Supports compound style ::: positiveCard+flow and ::: card+flow', () => {
        const md = `
::: positiveCard+flow
[Tag 1](action:filter1){ghost}
[Tag 2](action:filter2){ghost}
:::

::: card+flow
[Tag A](action:tagA)
[Tag B](action:tagB)
:::
    `.trim();
        const blocks = parser.parseToBlocks(md);
        expect(blocks.length).toBe(2);
        const el1 = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: {},
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        expect(el1.classList.contains('mdui-card')).toBe(true);
        expect(el1.classList.contains('mdui-card-positive')).toBe(true);
        expect(el1.classList.contains('mdui-flow')).toBe(true);
        expect(el1.querySelectorAll('.mdui-action-btn').length).toBe(2);
        const el2 = MarkdownBlockView.renderBlock({
            block: blocks[1],
            state: {},
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        expect(el2.classList.contains('mdui-card')).toBe(true);
        expect(el2.classList.contains('mdui-flow')).toBe(true);
        expect(el2.querySelectorAll('.mdui-action-btn').length).toBe(2);
    });
    it('SYNTAX.md: Renders action buttons inside flow with hugging layout', () => {
        const md = `
::: flow
[Cancel](action:cancel){secondary}
[Subscribe](action:subscribe){primary}
[Delete](action:delete){destructive}
:::
    `.trim();
        const blocks = parser.parseToBlocks(md);
        expect(blocks.length).toBe(1);
        const el = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: {},
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        expect(el.classList.contains('mdui-flow')).toBe(true);
        const buttons = el.querySelectorAll('.mdui-action-btn');
        expect(buttons.length).toBe(3);
    });
    it('AdaptiveFlowLayout: correctly applies mdui-flow class', async () => {
        const { AdaptiveFlowLayout } = await import('../src/adaptive/AdaptiveFlowLayout.js');
        const div = document.createElement('div');
        AdaptiveFlowLayout.apply(div);
        expect(div.classList.contains('mdui-flow')).toBe(true);
    });
    it('SYNTAX.md: Renders lists inside flow layout', () => {
        const md = `
::: flow
- Tag A
- Tag B
- Tag C
:::
    `.trim();
        const blocks = parser.parseToBlocks(md);
        expect(blocks.length).toBe(1);
        const el = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: {},
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        expect(el.classList.contains('mdui-flow')).toBe(true);
        const list = el.querySelector('.mdui-list');
        expect(list).not.toBeNull();
        const items = el.querySelectorAll('.mdui-list-item');
        expect(items.length).toBe(3);
    });
    it('CSS Specification: adaptive.css preserves width: auto for flow chips inside cards', async () => {
        const fs = await import('fs');
        const path = await import('path');
        const cssPath = path.resolve(__dirname, '../src/styles/adaptive.css');
        const css = fs.readFileSync(cssPath, 'utf-8');
        // Verify .mdui-flow .mdui-card has width: auto !important and display: inline-flex !important
        expect(css).toMatch(/\.mdui-flow\s+\.mdui-card[\s\S]*?width:\s*auto\s*!important/);
        expect(css).toMatch(/\.mdui-flow\s+\.mdui-card[\s\S]*?display:\s*inline-flex\s*!important/);
        // Verify .mdui-card .mdui-card excludes flow descendants (:not(.mdui-flow *))
        expect(css).toMatch(/\.mdui-card\s+\.mdui-card:not\(\.mdui-flow\s+\*\)/);
        expect(css).toMatch(/\.mdui-column\s+\.mdui-card:not\(\.mdui-flow\s+\*\)/);
        // Verify action button primary in card excludes flow (.mdui-card:not(.mdui-row):not(.mdui-flow))
        expect(css).toMatch(/\.mdui-card:not\(\.mdui-row\):not\(\.mdui-flow\)\s*>\s*\.mdui-action-btn-primary/);
    });
});
//# sourceMappingURL=flow-layout.test.js.map