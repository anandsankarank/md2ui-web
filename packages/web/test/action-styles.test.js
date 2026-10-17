// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import '../src/index.js';
import { MarkdownView } from '../src/MarkdownView.js';
import { MarkdownActionHelper } from '@a-mdui/core';
describe('SYNTAX.md Action Element Styles Specification Test Suite', () => {
    // =========================================================================
    // 1. Action Style Shorthand & Attribute Parsing (Core Parser)
    // =========================================================================
    describe('1. Style Attribute Parsing (SYNTAX.md Table lines 2085-2094)', () => {
        it('parses primary style: {primary} and {style:primary}', () => {
            expect(MarkdownActionHelper.parseStyleAttributes('{primary}').style).toBe('primary');
            expect(MarkdownActionHelper.parseStyleAttributes('{style:primary}').style).toBe('primary');
        });
        it('parses secondary style: {secondary} and {style:secondary} and defaults to secondary when omitted', () => {
            expect(MarkdownActionHelper.parseStyleAttributes('{secondary}').style).toBe('secondary');
            expect(MarkdownActionHelper.parseStyleAttributes('{style:secondary}').style).toBe('secondary');
            expect(MarkdownActionHelper.parseStyleAttributes('').style).toBe('secondary');
        });
        it('parses ghost style: {ghost} and {style:ghost}', () => {
            expect(MarkdownActionHelper.parseStyleAttributes('{ghost}').style).toBe('ghost');
            expect(MarkdownActionHelper.parseStyleAttributes('{style:ghost}').style).toBe('ghost');
        });
        it('parses destructive style: {destructive} and {style:destructive}', () => {
            expect(MarkdownActionHelper.parseStyleAttributes('{destructive}').style).toBe('destructive');
            expect(MarkdownActionHelper.parseStyleAttributes('{style:destructive}').style).toBe('destructive');
        });
        it('parses plain style: {plain} and {style:plain}', () => {
            expect(MarkdownActionHelper.parseStyleAttributes('{plain}').style).toBe('plain');
            expect(MarkdownActionHelper.parseStyleAttributes('{style:plain}').style).toBe('plain');
        });
        it('parses processing style: {processing} and {style:processing}', () => {
            expect(MarkdownActionHelper.parseStyleAttributes('{processing}').style).toBe('processing');
            expect(MarkdownActionHelper.parseStyleAttributes('{style:processing}').style).toBe('processing');
        });
        it('parses chevron and cell styles: {chevron}, {cell}, {tableview}, {style:chevron}', () => {
            expect(MarkdownActionHelper.parseStyleAttributes('{chevron}').style).toBe('chevron');
            expect(MarkdownActionHelper.parseStyleAttributes('{cell}').style).toBe('cell');
            expect(MarkdownActionHelper.parseStyleAttributes('{style:chevron}').style).toBe('chevron');
            expect(MarkdownActionHelper.parseStyleAttributes('{style:cell}').style).toBe('cell');
        });
        it('parses combined attributes: style, icon, subtitle, detail', () => {
            const res = MarkdownActionHelper.parseStyleAttributes('{cell, icon: gear, subtitle: Application preferences}');
            expect(res.style).toBe('cell');
            expect(res.icon).toBe('gear');
            expect(res.attributes['subtitle']).toBe('Application preferences');
        });
    });
    // =========================================================================
    // 2. DOM Rendering of Action Styles (Standalone Action Links)
    // =========================================================================
    describe('2. DOM Rendering of Action Links & Style Classes', () => {
        it('renders primary button with .mdui-action-btn-primary class', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `[Save Changes](action:save){primary}`;
            const btn = view.querySelector('button.mdui-action-btn');
            expect(btn).not.toBeNull();
            expect(btn.classList.contains('mdui-action-btn-primary')).toBe(true);
            expect(btn.textContent).toContain('Save Changes');
            document.body.removeChild(view);
        });
        it('renders secondary button with .mdui-action-btn-secondary (default when style omitted)', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `[Cancel](action:cancel)`;
            const btn = view.querySelector('button.mdui-action-btn');
            expect(btn).not.toBeNull();
            expect(btn.classList.contains('mdui-action-btn-secondary')).toBe(true);
            expect(btn.textContent).toContain('Cancel');
            document.body.removeChild(view);
        });
        it('renders ghost button with .mdui-action-btn-ghost class', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `[Dismiss](action:dismiss){ghost}`;
            const btn = view.querySelector('button.mdui-action-btn');
            expect(btn).not.toBeNull();
            expect(btn.classList.contains('mdui-action-btn-ghost')).toBe(true);
            document.body.removeChild(view);
        });
        it('renders destructive button with .mdui-action-btn-destructive class', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `[Delete Item](action:delete){destructive}`;
            const btn = view.querySelector('button.mdui-action-btn');
            expect(btn).not.toBeNull();
            expect(btn.classList.contains('mdui-action-btn-destructive')).toBe(true);
            document.body.removeChild(view);
        });
        it('renders plain button with .mdui-action-btn-plain class', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `[Tap Target](action:tap){plain}`;
            const btn = view.querySelector('button.mdui-action-btn');
            expect(btn).not.toBeNull();
            expect(btn.classList.contains('mdui-action-btn-plain')).toBe(true);
            document.body.removeChild(view);
        });
        it('renders processing button with .mdui-action-btn-processing and loading spinner indicator', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `[Saving...](action:saving){processing}`;
            const btn = view.querySelector('button.mdui-action-btn');
            expect(btn).not.toBeNull();
            expect(btn.classList.contains('mdui-action-btn-processing')).toBe(true);
            expect(btn.querySelector('.mdui-action-spinner')).not.toBeNull();
            document.body.removeChild(view);
        });
        it('renders chevron/cell button with .mdui-action-btn-cell and trailing disclosure chevron glyph', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `[Settings](action:openSettings){cell, icon: ⚙️, subtitle: Application preferences}`;
            const btn = view.querySelector('button.mdui-action-btn');
            expect(btn).not.toBeNull();
            expect(btn.classList.contains('mdui-action-btn-cell')).toBe(true);
            expect(btn.querySelector('.mdui-action-chevron')).not.toBeNull();
            expect(btn.querySelector('.mdui-action-subtitle')?.textContent).toBe('Application preferences');
            expect(btn.querySelector('.mdui-action-icon')?.textContent).toBe('⚙️');
            document.body.removeChild(view);
        });
    });
    // =========================================================================
    // 3. Multi-Line Action Blocks (!!! buttonId)
    // =========================================================================
    describe('3. Multi-Line Action Blocks (!!!)', () => {
        it('renders !!! block with explicit style: primary and icon', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
!!! signUpBtn
trigger: event:signUpTapped
style: primary
icon: 🚀
---
Create Free Account →
!!!
      `.trim();
            const btn = view.querySelector('#signUpBtn');
            expect(btn).not.toBeNull();
            expect(btn.classList.contains('mdui-action-btn-primary')).toBe(true);
            expect(btn.querySelector('.mdui-action-icon')?.textContent).toBe('🚀');
            expect(btn.textContent).toContain('Create Free Account →');
            document.body.removeChild(view);
        });
        it('renders !!! block with default style: secondary when style is omitted', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
!!! defaultBtn
trigger: event:clicked
---
Click Here
!!!
      `.trim();
            const btn = view.querySelector('#defaultBtn');
            expect(btn).not.toBeNull();
            expect(btn.classList.contains('mdui-action-btn-secondary')).toBe(true);
            document.body.removeChild(view);
        });
        it('renders !!! block with style: destructive', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
!!! deleteBtn
trigger: action:deleteAccount
style: destructive
---
Delete Account Permanently
!!!
      `.trim();
            const btn = view.querySelector('#deleteBtn');
            expect(btn).not.toBeNull();
            expect(btn.classList.contains('mdui-action-btn-destructive')).toBe(true);
            document.body.removeChild(view);
        });
        it('renders custom namespaced action style (e.g. app:pillWithIcon)', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
!!! customBtn
trigger: event:custom
style: app:pillWithIcon
---
Custom Styled CTA
!!!
      `.trim();
            const btn = view.querySelector('#customBtn');
            expect(btn).not.toBeNull();
            expect(btn.classList.contains('mdui-action-btn-custom')).toBe(true);
            expect(btn.classList.contains('mdui-style-app-pillWithIcon')).toBe(true);
            document.body.removeChild(view);
        });
    });
    // =========================================================================
    // 4. Action Row Layouts & Spacers (SYNTAX.md lines 2002-2022)
    // =========================================================================
    describe('4. Action Row Layouts & Spacers', () => {
        it('renders split space-between action row with ... spacer: [Cancel]{ghost} ... [Confirm]{primary}', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `[Cancel](action:cancel){ghost} ... [Confirm](action:confirm){primary}`;
            const row = view.querySelector('.mdui-action-row');
            expect(row).not.toBeNull();
            expect(row.querySelector('.mdui-action-spacer')).not.toBeNull();
            const btns = row.querySelectorAll('.mdui-action-btn');
            expect(btns.length).toBe(2);
            expect(btns[0].classList.contains('mdui-action-btn-ghost')).toBe(true);
            expect(btns[1].classList.contains('mdui-action-btn-primary')).toBe(true);
            document.body.removeChild(view);
        });
        it('renders equal 50/50 flex-grow row with = operator: [Decline] = [Accept]{primary}', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `[Decline](action:decline) = [Accept](action:accept){primary}`;
            const row = view.querySelector('.mdui-action-row');
            expect(row).not.toBeNull();
            expect(row.getAttribute('data-equal-split')).toBe('true');
            const btns = row.querySelectorAll('.mdui-action-btn');
            expect(btns.length).toBe(2);
            expect(btns[0].style.flex).toContain('1 1 0');
            expect(btns[1].style.flex).toContain('1 1 0');
            document.body.removeChild(view);
        });
        it('renders centered buttons with spacers on both ends: ... [A] [B] ...', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `... [Decline](action:decline) [Accept](action:accept){primary} ...`;
            const row = view.querySelector('.mdui-action-row');
            expect(row).not.toBeNull();
            const spacers = row.querySelectorAll('.mdui-action-spacer');
            expect(spacers.length).toBe(2);
            document.body.removeChild(view);
        });
    });
    // =========================================================================
    // 5. Interactive Execution & State Mutation
    // =========================================================================
    describe('5. Interactive Execution & State Mutation', () => {
        it('executes trigger: set: count = count + 1 on click', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.values = { count: 10 };
            view.content = `[Increment](set: count = count + 1){primary}`;
            let actionDetail = null;
            view.addEventListener('action', (e) => {
                actionDetail = e.detail;
            });
            const btn = view.querySelector('button.mdui-action-btn');
            btn.click();
            expect(actionDetail).not.toBeNull();
            expect(view.values['count']).toBe(11);
            document.body.removeChild(view);
        });
        it('respects dynamic disabled:<expr> on button', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.values = { isSubmitting: true };
            view.content = `
!!! submitBtn
trigger: action:submit
style: primary
disabled: isSubmitting
---
Submit
!!!
      `.trim();
            let btn = view.querySelector('#submitBtn');
            expect(btn.disabled).toBe(true);
            // Now enable button
            view.values = { isSubmitting: false };
            btn = view.querySelector('#submitBtn');
            expect(btn.disabled).toBe(false);
            document.body.removeChild(view);
        });
    });
});
//# sourceMappingURL=action-styles.test.js.map