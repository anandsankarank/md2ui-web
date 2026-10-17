// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import '../src/index.js';
import { MarkdownView } from '../src/MarkdownView.js';
describe('SYNTAX.md Background Images & Contrast Scrims Specification Test Suite', () => {
    it('SYNTAX.md: Applies dark contrast scrim and .mdui-scrim-dark by default on hero containers with bg-image', () => {
        const view = new MarkdownView();
        document.body.appendChild(view);
        view.content = `
::: hero
bg-image: https://images.unsplash.com/photo-1519681393784-d120267933ba
---
# Welcome to MarkdownUI
Next-generation native Markdown engine.
:::
    `.trim();
        const hero = view.querySelector('.mdui-hero');
        expect(hero).not.toBeNull();
        expect(hero.classList.contains('mdui-has-bg-image')).toBe(true);
        expect(hero.classList.contains('mdui-scrim-dark')).toBe(true);
        // Verify dark contrast scrim linear-gradient is applied before the URL
        expect(hero.style.backgroundImage).toContain('linear-gradient');
        expect(hero.style.backgroundImage).toContain('rgba(10, 15, 30');
        expect(hero.style.backgroundImage).toContain('photo-1519681393784-d120267933ba');
        document.body.removeChild(view);
    });
    it('SYNTAX.md: Applies dark contrast scrim on cards with bg-image', () => {
        const view = new MarkdownView();
        document.body.appendChild(view);
        view.content = `
::: card
bg-image: https://images.unsplash.com/photo-card
---
### Card Headline
Card description over photo.
:::
    `.trim();
        const card = view.querySelector('.mdui-card');
        expect(card).not.toBeNull();
        expect(card.classList.contains('mdui-has-bg-image')).toBe(true);
        expect(card.classList.contains('mdui-scrim-dark')).toBe(true);
        expect(card.style.backgroundImage).toContain('linear-gradient');
        document.body.removeChild(view);
    });
    it('SYNTAX.md: Supports explicit scrim: light attribute', () => {
        const view = new MarkdownView();
        document.body.appendChild(view);
        view.content = `
::: hero
bg-image: https://images.unsplash.com/photo-light
scrim: light
---
# Light Theme Hero
Dark text over light scrim.
:::
    `.trim();
        const hero = view.querySelector('.mdui-hero');
        expect(hero).not.toBeNull();
        expect(hero.classList.contains('mdui-scrim-light')).toBe(true);
        expect(hero.style.backgroundImage).toContain('rgba(255, 255, 255');
        document.body.removeChild(view);
    });
    it('SYNTAX.md: Supports explicit scrim: none attribute for raw photo without overlay', () => {
        const view = new MarkdownView();
        document.body.appendChild(view);
        view.content = `
::: hero
bg-image: https://images.unsplash.com/photo-raw
scrim: none
---
# Raw Image
No scrim applied.
:::
    `.trim();
        const hero = view.querySelector('.mdui-hero');
        expect(hero).not.toBeNull();
        expect(hero.classList.contains('mdui-has-bg-image')).toBe(true);
        expect(hero.classList.contains('mdui-scrim-dark')).toBe(false);
        expect(hero.style.backgroundImage).not.toContain('linear-gradient');
        expect(hero.style.backgroundImage).toContain('url(');
        document.body.removeChild(view);
    });
});
//# sourceMappingURL=background-image-contrast.test.js.map