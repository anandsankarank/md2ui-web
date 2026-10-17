// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { MarkdownSAXParser } from '@a-mdui/core';
import { MarkdownBlockView } from '../src/components/MarkdownBlockView.js';
function renderMD(source, initialState = {}) {
    const state = { ...initialState };
    const parser = new MarkdownSAXParser();
    const blocks = parser.parseToBlocks(source);
    const container = document.createElement('div');
    container.className = 'test-root';
    for (const block of blocks) {
        container.appendChild(MarkdownBlockView.renderBlock({
            block,
            state,
            onStateChange: (k, v) => {
                state[k] = v;
            },
            onAction: () => { }
        }));
    }
    return { container, state };
}
describe('Row Layout with Single Selection and Spacers', () => {
    describe('1. Single Selection Card Layout in ::: row', () => {
        it('renders single selection cards as siblings inside .mdui-row with card-selection wrapper classes', () => {
            const source = `
::: row
??? pro: singleSelection "Pro Member" group=accountTier style=card
??? standard: singleSelection "Free Tier" group=accountTier style=card
:::
`;
            const { container } = renderMD(source, { accountTier: 'pro' });
            const row = container.querySelector('.mdui-row');
            expect(row).not.toBeNull();
            const wrappers = row.querySelectorAll('.mdui-input-wrapper');
            expect(wrappers.length).toBe(2);
            // Verify wrapper classes for flex row sizing
            expect(wrappers[0].classList.contains('mdui-input-card-selection')).toBe(true);
            expect(wrappers[0].classList.contains('mdui-input-single-selection')).toBe(true);
            expect(wrappers[1].classList.contains('mdui-input-card-selection')).toBe(true);
            expect(wrappers[1].classList.contains('mdui-input-single-selection')).toBe(true);
            // Verify cards inside wrappers
            const card1 = wrappers[0].querySelector('.mdui-selection-card');
            const card2 = wrappers[1].querySelector('.mdui-selection-card');
            expect(card1).not.toBeNull();
            expect(card2).not.toBeNull();
            // Verify radio inputs
            const radio1 = card1.querySelector('input[type="radio"]');
            const radio2 = card2.querySelector('input[type="radio"]');
            expect(radio1).not.toBeNull();
            expect(radio2).not.toBeNull();
            expect(radio1.checked).toBe(true);
            expect(radio2.checked).toBe(false);
            expect(radio1.name).toBe('radio_group_accountTier');
            expect(radio2.name).toBe('radio_group_accountTier');
        });
        it('renders multi-line singleSelection cards inside ::: row matching Showcase.mdui', () => {
            const source = `
::: row
??? pro
typeOf: singleSelection
group: accountTier
style: card
---
**Pro Member**
???

??? standard
typeOf: singleSelection
group: accountTier
style: card
---
**Free Tier**
???
:::
`;
            const { container, state } = renderMD(source, { accountTier: 'standard' });
            const row = container.querySelector('.mdui-row');
            expect(row).not.toBeNull();
            const wrappers = row.querySelectorAll('.mdui-input-wrapper');
            expect(wrappers.length).toBe(2);
            expect(wrappers[0].classList.contains('mdui-input-card-selection')).toBe(true);
            expect(wrappers[1].classList.contains('mdui-input-card-selection')).toBe(true);
            const radio1 = wrappers[0].querySelector('input[type="radio"]');
            const radio2 = wrappers[1].querySelector('input[type="radio"]');
            expect(radio1.checked).toBe(false);
            expect(radio2.checked).toBe(true);
            // Verify that no duplicate .mdui-input-notes element is rendered below the card
            expect(wrappers[0].querySelector('.mdui-input-notes')).toBeNull();
            expect(wrappers[1].querySelector('.mdui-input-notes')).toBeNull();
            expect(wrappers[0].querySelectorAll('.mdui-selection-text').length).toBe(1);
            expect(wrappers[0].textContent?.trim()).toBe('Pro Member');
            // Clicking radio1 changes state
            radio1.checked = true;
            radio1.dispatchEvent(new Event('change'));
            expect(state.accountTier).toBe('pro');
        });
        it('renders inline plain radio selection inside ::: row with inline-selection wrapper class', () => {
            const source = `
::: row
??? opt1: singleSelection "Option 1" group=choice
??? opt2: singleSelection "Option 2" group=choice
:::
`;
            const { container } = renderMD(source);
            const row = container.querySelector('.mdui-row');
            expect(row).not.toBeNull();
            const wrappers = row.querySelectorAll('.mdui-input-wrapper');
            expect(wrappers.length).toBe(2);
            expect(wrappers[0].classList.contains('mdui-input-inline-selection')).toBe(true);
            expect(wrappers[1].classList.contains('mdui-input-inline-selection')).toBe(true);
            expect(wrappers[0].classList.contains('mdui-input-card-selection')).toBe(false);
        });
        it('renders segmented input with colon array options and default selection', () => {
            const source = `??? billingCycle: segmented "Billing Cycle" options:["Monthly", "Annually", "Lifetime"] default:"Annually"`;
            const { container, state } = renderMD(source);
            const segmented = container.querySelector('.mdui-segmented');
            expect(segmented).not.toBeNull();
            const buttons = segmented.querySelectorAll('button.mdui-segmented-btn');
            expect(buttons.length).toBe(3);
            expect(buttons[0].textContent?.trim()).toBe('Monthly');
            expect(buttons[1].textContent?.trim()).toBe('Annually');
            expect(buttons[2].textContent?.trim()).toBe('Lifetime');
            // Annually is selected by default
            expect(buttons[1].getAttribute('data-selected')).toBe('true');
            expect(buttons[0].getAttribute('data-selected')).toBeNull();
            expect(buttons[2].getAttribute('data-selected')).toBeNull();
            // Clicking Lifetime changes state and selection
            buttons[2].click();
            expect(buttons[2].getAttribute('data-selected')).toBe('true');
            expect(buttons[1].getAttribute('data-selected')).toBeNull();
            expect(state.billingCycle).toBe('Lifetime');
        });
    });
    describe('2. Block Spacer (::: spacer)', () => {
        it('renders ::: spacer inside ::: row with .mdui-spacer class', () => {
            const source = `
::: row
!!! exploreBtn
style: primary
---
Get Started →
!!!
::: spacer
:::
{green}● v2.0 Live{}
:::
`;
            const { container } = renderMD(source);
            const row = container.querySelector('.mdui-row');
            expect(row).not.toBeNull();
            const spacer = row.querySelector('.mdui-spacer');
            expect(spacer).not.toBeNull();
            expect(spacer.tagName.toLowerCase()).toBe('div');
            // The spacer is placed between the button and the badge
            expect(row.children.length).toBe(3);
            expect(row.children[0].classList.contains('mdui-action-btn')).toBe(true);
            expect(row.children[1].classList.contains('mdui-spacer')).toBe(true);
        });
        it('renders ::: spacer inside ::: card to push bottom action', () => {
            const source = `
::: card
### Starter Plan
**Free forever**
::: spacer
:::
!!! selectStarter
style: secondary
---
Select Plan
!!!
:::
`;
            const { container } = renderMD(source);
            const card = container.querySelector('.mdui-card');
            expect(card).not.toBeNull();
            const spacer = card.querySelector('.mdui-spacer');
            expect(spacer).not.toBeNull();
        });
        it('renders ::: spacer with explicit numeric height/size', () => {
            const source = `
::: spacer 32
:::
`;
            const { container } = renderMD(source);
            const spacer = container.querySelector('.mdui-spacer');
            expect(spacer).not.toBeNull();
            expect(spacer.style.height).toBe('32px');
            expect(spacer.style.flex).toBe('0 0 32px');
        });
        it('renders ::: spacer with height attribute in header', () => {
            const source = `
::: spacer
height: 48
:::
`;
            const { container } = renderMD(source);
            const spacer = container.querySelector('.mdui-spacer');
            expect(spacer).not.toBeNull();
            expect(spacer.style.height).toBe('48px');
            expect(spacer.style.flex).toBe('0 0 48px');
        });
    });
    describe('3. Action Row Spacer (...)', () => {
        it('renders ... as .mdui-action-spacer in single-line action rows', () => {
            const source = `[Cancel](action:cancel){ghost} ... [Confirm](action:confirm){primary}`;
            const { container } = renderMD(source);
            const actionRow = container.querySelector('.mdui-action-row');
            expect(actionRow).not.toBeNull();
            const spacer = actionRow.querySelector('.mdui-action-spacer');
            expect(spacer).not.toBeNull();
            expect(actionRow.children.length).toBe(3);
            expect(actionRow.children[0].classList.contains('mdui-action-btn-ghost')).toBe(true);
            expect(actionRow.children[1].classList.contains('mdui-action-spacer')).toBe(true);
            expect(actionRow.children[2].classList.contains('mdui-action-btn-primary')).toBe(true);
        });
    });
    describe('4. Selection Option Alignment', () => {
        it('ensures selection option wrappers and cards are styled for left alignment', () => {
            const componentsCss = fs.readFileSync(path.resolve(__dirname, '../src/styles/components.css'), 'utf8');
            const adaptiveCss = fs.readFileSync(path.resolve(__dirname, '../src/styles/adaptive.css'), 'utf8');
            // components.css has left alignment for selection options
            expect(componentsCss).toMatch(/\.mdui-input-single-selection,[\s\S]*?align-self:\s*flex-start;\s*text-align:\s*left;/);
            // adaptive.css sets margin-inline-start: 0 and align-self: flex-start
            expect(adaptiveCss).toMatch(/\.mdui-input-single-selection,[\s\S]*?margin-inline-start:\s*0\s*!important;\s*margin-inline-end:\s*auto\s*!important;\s*align-self:\s*flex-start\s*!important;/);
        });
    });
});
//# sourceMappingURL=row-selection-spacer.test.js.map