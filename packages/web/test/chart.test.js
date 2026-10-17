// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from 'vitest';
import { MarkdownSAXParser } from '@a-mdui/core';
import { MarkdownBlockView, defaultTheme } from '../src/index.js';
describe('MarkdownChartView Visual Styling & Tooltips', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
    });
    const chartMarkdown = `
::: barChart selection: @selectedChannel trigger: event:channelSelected
#### Sessions by Acquisition Channel
Tap a channel to inspect session volume for the current month.

| Channel | Sessions |
| :--- | ---: |
| Organic Search | 42500 |
| Paid Social | 18200 |
| Direct | 26800 |
| Referral | 9400 |
| Email | 15300 |
:::
  `.trim();
    it('word-wraps multi-word chart labels using svg tspans without ellipsis truncation', () => {
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(chartMarkdown);
        expect(blocks.length).toBe(1);
        const el = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: {},
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        const labels = el.querySelectorAll('.mdui-chart-label');
        expect(labels.length).toBe(5);
        // Label 0: "Organic Search" should wrap into 2 tspans: "Organic" and "Search"
        const tspans0 = labels[0].querySelectorAll('tspan');
        expect(tspans0.length).toBe(2);
        expect(tspans0[0].textContent).toBe('Organic');
        expect(tspans0[1].textContent).toBe('Search');
        // Label 1: "Paid Social" should wrap into 2 tspans: "Paid" and "Social"
        const tspans1 = labels[1].querySelectorAll('tspan');
        expect(tspans1.length).toBe(2);
        expect(tspans1[0].textContent).toBe('Paid');
        expect(tspans1[1].textContent).toBe('Social');
        // Label 2: "Direct" should have 1 tspan
        const tspans2 = labels[2].querySelectorAll('tspan');
        expect(tspans2.length).toBe(1);
        expect(tspans2[0].textContent).toBe('Direct');
    });
    it('renders chart without tooltip on load, and shows tooltip only when interacted', () => {
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(chartMarkdown);
        const el = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: { selectedChannel: 'Organic Search' },
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        // Tooltip exists in DOM but MUST NOT be visible on initial load without interaction
        const tooltip = el.querySelector('.mdui-chart-tooltip');
        expect(tooltip).not.toBeNull();
        expect(tooltip?.classList.contains('visible')).toBe(false);
        // SVG has selection class and active bar group has active class
        const svg = el.querySelector('.mdui-chart-svg');
        expect(svg?.classList.contains('mdui-chart-has-selection')).toBe(true);
        const activeBar = el.querySelector('.mdui-bar-group.active');
        expect(activeBar).not.toBeNull();
        expect(activeBar?.querySelector('.mdui-chart-label')?.textContent).toContain('Organic');
        // Hover interaction: trigger mouseenter on the bar
        activeBar.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
        expect(tooltip?.classList.contains('visible')).toBe(true);
        // Displays category name
        const header = tooltip?.querySelector('.mdui-chart-tooltip-header');
        expect(header?.textContent).toBe('Organic Search');
        // Displays formatted numeric value
        const val = tooltip?.querySelector('.mdui-chart-tooltip-val');
        expect(val?.textContent).toBe('42,500');
        // Displays percentage badge: 42500 / 112200 ≈ 37.9%
        const badge = tooltip?.querySelector('.mdui-chart-tooltip-badge');
        expect(badge?.textContent).toBe('37.9%');
        // When mouse leaves the bar, tooltip hides
        activeBar.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
        expect(tooltip?.classList.contains('visible')).toBe(false);
    });
    it('allows selecting another bar and toggling/deselecting an already selected bar', () => {
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(chartMarkdown);
        let updatedKey = '';
        let updatedVal = null;
        const el = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: { selectedChannel: 'Organic Search' },
            onStateChange: (k, v) => {
                updatedKey = k;
                updatedVal = v;
            },
            onAction: () => { },
            theme: defaultTheme
        });
        const barGroups = el.querySelectorAll('.mdui-bar-group');
        expect(barGroups.length).toBe(5);
        // 1. Click bar 2 ("Direct") -> selects Direct
        barGroups[2].dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(updatedKey).toBe('selectedChannel');
        expect(updatedVal).toBe('Direct');
        // 2. Click bar 0 ("Organic Search") which is currently active in state -> deselects to ''
        barGroups[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(updatedKey).toBe('selectedChannel');
        expect(updatedVal).toBe('');
    });
    it('supports interactive multi-line charts with hover crosshair and tooltips', () => {
        const lineChartMarkdown = `
::: lineChart interactive selection: @selectedMonth
#### Monthly Recurring Revenue
2025 vs. 2026 growth trajectory.

| Month | 2025 | 2026 |
| :--- | ---: | ---: |
| Jan | $98k | $118k |
| Feb | $102k | $124k |
| Mar | $110k | $131k |
| Apr | $115k | $139k |
| May | $121k | $148k |
:::
    `.trim();
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(lineChartMarkdown);
        let selectedMonthVal = '';
        const el = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: { selectedMonth: '' },
            onStateChange: (k, v) => {
                if (k === 'selectedMonth')
                    selectedMonthVal = String(v);
            },
            onAction: () => { },
            theme: defaultTheme
        });
        const multilineContainer = el.querySelector('.mdui-chart-multiline-container');
        expect(multilineContainer).not.toBeNull();
        // Crosshair exists and starts hidden
        const crosshair = el.querySelector('.mdui-chart-crosshair');
        expect(crosshair).not.toBeNull();
        expect(crosshair.style.opacity).toBe('0');
        // Tooltip starts hidden (no tooltip on load)
        const tooltip = el.querySelector('.mdui-chart-line-tooltip');
        expect(tooltip).not.toBeNull();
        expect(tooltip?.classList.contains('visible')).toBe(false);
        // Interactive hit rects exist for all 5 months
        const hitRects = el.querySelectorAll('rect[fill="transparent"]');
        expect(hitRects.length).toBe(5);
        // Hover over Mar (index 2)
        hitRects[2].dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
        expect(crosshair.style.opacity).toBe('1');
        expect(tooltip?.classList.contains('visible')).toBe(true);
        const tooltipHeader = tooltip?.querySelector('.mdui-chart-tooltip-header');
        expect(tooltipHeader?.textContent).toBe('Mar');
        const seriesRows = tooltip?.querySelectorAll('.mdui-chart-tooltip-row');
        expect(seriesRows?.length).toBe(2);
        expect(seriesRows?.[0].textContent).toContain('2025:');
        expect(seriesRows?.[0].textContent).toContain('$110k');
        expect(seriesRows?.[1].textContent).toContain('2026:');
        expect(seriesRows?.[1].textContent).toContain('$131k');
        // Percentage growth badge (+19.1%)
        const badge = tooltip?.querySelector('.mdui-chart-tooltip-badge');
        expect(badge).not.toBeNull();
        expect(badge?.textContent).toContain('+19.1%');
        // Mouse leave hides tooltip & crosshair
        hitRects[2].dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
        expect(crosshair.style.opacity).toBe('0');
        expect(tooltip?.classList.contains('visible')).toBe(false);
        // Clicking a month triggers selection
        hitRects[2].dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(selectedMonthVal).toBe('Mar');
    });
    it('supports pie chart deselect toggle and center text update', () => {
        const pieMarkdown = `
::: pieChart selection: @selectedPlan
#### Plan Mix
Active subscriptions by tier.

| Plan | Share |
| :--- | ---: |
| Enterprise | 38% |
| Growth | 34% |
| Starter | 21% |
| Trial | 7% |
:::
    `.trim();
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(pieMarkdown);
        let planVal = 'Enterprise';
        const el = MarkdownBlockView.renderBlock({
            block: blocks[0],
            state: { selectedPlan: 'Enterprise' },
            onStateChange: (k, v) => {
                if (k === 'selectedPlan')
                    planVal = String(v);
            },
            onAction: () => { },
            theme: defaultTheme
        });
        const slices = el.querySelectorAll('.mdui-donut-slice');
        expect(slices.length).toBe(4);
        // Initial selected slice 0 ('Enterprise') is active
        expect(slices[0].classList.contains('active')).toBe(true);
        // Clicking active slice toggles deselect to ''
        slices[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(planVal).toBe('');
        expect(slices[0].classList.contains('active')).toBe(false);
        // Clicking Growth (index 1) selects 'Growth'
        slices[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(planVal).toBe('Growth');
    });
    it('hides conditional milestone card when no chart item is selected (if: selectedMilestone)', () => {
        const md = `
::: progressChart selection: selectedMilestone interactive
#### Sprint Milestone Progress (0–100%)

| Milestone | Completion |
| :--- | ---: |
| UI/UX Design System | 100% |
| Documentation | 20% |
:::

::: card if: selectedMilestone
#### Milestone: {{selectedMilestone}}
Status: **{{selectedPercent}}** completed.
:::
    `.trim();
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(md);
        expect(blocks.length).toBe(2);
        // 1. When selectedMilestone is empty / not selected
        const hiddenCard = MarkdownBlockView.renderBlock({
            block: blocks[1],
            state: { selectedMilestone: '' },
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        expect(hiddenCard.style.display).toBe('none');
        // 2. When selectedMilestone is selected
        const visibleCard = MarkdownBlockView.renderBlock({
            block: blocks[1],
            state: { selectedMilestone: 'Documentation', selectedPercent: 20 },
            onStateChange: () => { },
            onAction: () => { },
            theme: defaultTheme
        });
        expect(visibleCard.style.display).not.toBe('none');
        expect(visibleCard.textContent).toContain('Milestone: Documentation');
        expect(visibleCard.textContent).toContain('Status: 20 completed.');
    });
});
//# sourceMappingURL=chart.test.js.map