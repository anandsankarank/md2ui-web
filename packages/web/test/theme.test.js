// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { themeToCssVariables } from '@a-mdui/core';
import { darkTheme, fintechTheme, createBrandTheme } from '../src/styles/themes.js';
import { MarkdownCustomStyleRegistry } from '../src/custom/MarkdownCustomStyleRegistry.js';
describe('MarkdownUI Style Overrides & Brand Theming', () => {
    it('converts theme tokens into --mdui-* CSS custom properties', () => {
        const brandTheme = {
            name: 'acme-corp',
            colors: {
                primary: '#ff5500',
                primaryHover: '#e04b00',
                background: '#1a1a1a',
                surface: '#242424',
                border: '#333333',
                text: '#ffffff',
                destructive: '#ff0033'
            },
            radii: {
                card: '20px',
                button: '999px'
            },
            spacing: {
                base: '24px',
                maxParagraphWidth: '800px',
                maxInputWidth: '600px'
            }
        };
        const vars = themeToCssVariables(brandTheme);
        expect(vars['--mdui-color-primary']).toBe('#ff5500');
        expect(vars['--mdui-color-primary-hover']).toBe('#e04b00');
        expect(vars['--mdui-color-background']).toBe('#1a1a1a');
        expect(vars['--mdui-radius-card']).toBe('20px');
        expect(vars['--mdui-radius-button']).toBe('999px');
        expect(vars['--mdui-spacing']).toBe('24px');
        expect(vars['--mdui-max-paragraph-width']).toBe('800px');
        expect(vars['--mdui-max-input-width']).toBe('600px');
    });
    it('generates dynamic brand themes with createBrandTheme helper', () => {
        const purpleBrand = createBrandTheme('#7c3aed', true);
        const vars = themeToCssVariables(purpleBrand);
        expect(vars['--mdui-color-primary']).toBe('#7c3aed');
        expect(vars['--mdui-color-background']).toBe('#0f172a');
        expect(vars['--mdui-color-text']).toBe('#f8fafc');
    });
    it('allows registering custom style renderers and overriding default element renderers', () => {
        const registry = new MarkdownCustomStyleRegistry();
        // Register a custom domain archetype
        registry.register('app:statCard', (ctx) => {
            const el = document.createElement('div');
            el.className = 'my-custom-stat-card';
            el.textContent = `Custom: ${ctx.block.rawText}`;
            return el;
        });
        // Override built-in card renderer
        registry.override('card', (ctx) => {
            const el = document.createElement('section');
            el.className = 'brand-custom-card';
            return el;
        });
        expect(registry.has('app:statCard')).toBe(true);
        expect(registry.getRenderer('app:statCard')).toBeDefined();
        expect(registry.getOverride('card')).toBeDefined();
    });
    it('purges stale --mdui-* inline properties when switching from dark to light themes', async () => {
        const { applyTheme } = await import('../src/styles/themes.js');
        const el = document.createElement('div');
        // First apply dark theme (which defines cardBackground and codeBackground)
        applyTheme(el, darkTheme);
        expect(el.style.getPropertyValue('--mdui-color-card-bg')).toBe('#111827');
        expect(el.style.getPropertyValue('--mdui-color-code-bg')).toBe('#030712');
        // Next apply a custom brand theme without codeBackground
        const lightCustom = {
            name: 'light-clean',
            colors: {
                primary: '#2563eb',
                background: '#ffffff',
                cardBackground: '#f8fafc'
            }
        };
        applyTheme(el, lightCustom);
        // cardBackground is updated to the new light value
        expect(el.style.getPropertyValue('--mdui-color-card-bg')).toBe('#f8fafc');
        // codeBackground from darkTheme must be purged, NOT left dangling
        expect(el.style.getPropertyValue('--mdui-color-code-bg')).toBe('');
    });
    it('updates MarkdownView theme attributes and triggers re-render when view.theme changes', async () => {
        const { MarkdownView } = await import('../src/MarkdownView.js');
        const view = new MarkdownView();
        view.content = '# Dynamic Theming Test\n::: card\nHello themed world\n:::';
        document.body.appendChild(view);
        // Initial default theme
        expect(view.getAttribute('data-mdui-theme')).toBe('default');
        expect(view.classList.contains('mdui-theme-dark')).toBe(false);
        // Switch to dark theme
        view.theme = darkTheme;
        expect(view.getAttribute('data-mdui-theme')).toBe('dark');
        expect(view.classList.contains('mdui-theme-dark')).toBe(true);
        expect(view.style.getPropertyValue('--mdui-color-background')).toBe('#090d16');
        // Switch to fintech theme
        view.theme = fintechTheme;
        expect(view.getAttribute('data-mdui-theme')).toBe('fintech');
        expect(view.classList.contains('mdui-theme-dark')).toBe(false);
        expect(view.classList.contains('mdui-theme-light')).toBe(true);
        expect(view.style.getPropertyValue('--mdui-color-primary')).toBe('#059669');
        document.body.removeChild(view);
    });
});
//# sourceMappingURL=theme.test.js.map