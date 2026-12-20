// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { MarkdownSAXParser } from '@a-mdui/core';
import { MarkdownBlockView } from '../src/components/MarkdownBlockView.js';
import { defaultTheme, fintechTheme, createBrandTheme, applyTheme } from '../src/styles/themes.js';
import { MarkdownCustomStyleRegistry } from '../src/custom/MarkdownCustomStyleRegistry.js';

describe('MarkdownView DOM Integration & Style Overrides', () => {
  it('renders complete markdown block tree into standard HTML elements', () => {
    const parser = new MarkdownSAXParser();
    const md = `
# Dashboard
### $128,450 {+14.2%}
::: card
??? qty "Quantity" number default=5
[Confirm](action:confirm){primary}
:::
    `.trim();

    const state = { qty: 5 };
    const blocks = parser.parseToBlocks(md);

    // Mock document if in node
    const container = document.createElement('div');
    const actionsCalled: any[] = [];

    for (const block of blocks) {
      const el = MarkdownBlockView.renderBlock({
        block,
        state,
        onStateChange: (k, v) => { state[k as 'qty'] = v as number; },
        onAction: (act) => { actionsCalled.push(act); },
        theme: defaultTheme
      });
      container.appendChild(el);
    }

    expect(container.querySelector('.mdui-heading')?.textContent).toContain('Dashboard');
    expect(container.querySelector('.mdui-metric-numeral')?.textContent).toBe('$128,450');
    expect(container.querySelector('.mdui-metric-pill')?.textContent).toContain('↑ +14.2%');
    expect(container.querySelector('.mdui-card')).not.toBeNull();
    expect(container.querySelector('.mdui-input-wrapper')).not.toBeNull();
    expect(container.querySelector('.mdui-action-btn-primary')?.textContent).toBe('Confirm');
  });

  it('allows consuming applications to override element styles and CSS properties', () => {
    const container = document.createElement('div');
    const brand = createBrandTheme('#ff4500'); // Orange brand

    applyTheme(container, brand);
    expect(container.style.getPropertyValue('--mdui-color-primary')).toBe('#ff4500');

    // Custom radii
    container.style.setProperty('--mdui-radius-card', '24px');
    container.style.setProperty('--mdui-radius-button', '999px');
    expect(container.style.getPropertyValue('--mdui-radius-card')).toBe('24px');
    expect(container.style.getPropertyValue('--mdui-radius-button')).toBe('999px');
  });

  it('supports custom class names on every element kind', () => {
    const parser = new MarkdownSAXParser();
    const md = '# Title\n[Button](action:test){primary}';
    const blocks = parser.parseToBlocks(md);

    const container = document.createElement('div');
    for (const block of blocks) {
      const el = MarkdownBlockView.renderBlock({
        block,
        state: {},
        onStateChange: () => {},
        onAction: () => {},
        theme: {
          classNames: {
            heading1: 'my-custom-title-class',
            action: 'my-custom-btn-class'
          }
        }
      });
      container.appendChild(el);
    }

    expect(container.querySelector('h1')?.className).toContain('my-custom-title-class');
    expect(container.querySelector('button')?.className).toContain('my-custom-btn-class');
  });

  it('preserves scroll position and active state during live state updates', async () => {
    const { MarkdownView } = await import('../src/MarkdownView.js');
    const scrollContainer = document.createElement('div');
    scrollContainer.style.overflowY = 'auto';
    scrollContainer.style.height = '200px';

    const view = new MarkdownView();
    scrollContainer.appendChild(view);
    document.body.appendChild(scrollContainer);

    view.content = `
# Title
::: card
??? isChecked "Enable Feature" toggle
:::
    `.trim();

    // Simulate scrolled container
    scrollContainer.scrollTop = 150;

    // Trigger state change
    view.handleStateChange('isChecked', true);

    // Scroll should be preserved and not reset to 0
    expect(scrollContainer.scrollTop).toBe(150);

    const toggle = view.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(toggle).not.toBeNull();
    expect(toggle.checked).toBe(true);

    document.body.removeChild(scrollContainer);
  });

  it('keeps looped toggle buttons independent without turning all on', async () => {
    const { MarkdownView } = await import('../src/MarkdownView.js');
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.values = {
      tasks: [
        { id: 'task-1', title: 'Task One', isCompleted: false },
        { id: 'task-2', title: 'Task Two', isCompleted: false },
        { id: 'task-3', title: 'Task Three', isCompleted: false }
      ]
    };

    view.content = `
~~~ tasks as task
??? tasks[{{task.id}}].isCompleted
type: toggle
---
{{task.title}}
???
~~~
    `.trim();

    const checkboxes = view.querySelectorAll('input[type="checkbox"]') as NodeListOf<HTMLInputElement>;
    expect(checkboxes.length).toBe(3);
    expect(checkboxes[0].checked).toBe(false);
    expect(checkboxes[1].checked).toBe(false);
    expect(checkboxes[2].checked).toBe(false);

    // Each checkbox must have a distinct resolved ID
    expect(checkboxes[0].id).toBe('input_tasks[task-1].isCompleted');
    expect(checkboxes[1].id).toBe('input_tasks[task-2].isCompleted');
    expect(checkboxes[2].id).toBe('input_tasks[task-3].isCompleted');

    // Simulate clicking toggle 1 (dispatch change event)
    checkboxes[0].checked = true;
    checkboxes[0].dispatchEvent(new Event('change', { bubbles: true }));

    const updatedCheckboxes = view.querySelectorAll('input[type="checkbox"]') as NodeListOf<HTMLInputElement>;
    expect(updatedCheckboxes[0].checked).toBe(true);
    expect(updatedCheckboxes[1].checked).toBe(false); // MUST STAY FALSE!
    expect(updatedCheckboxes[2].checked).toBe(false); // MUST STAY FALSE!

    // Verify structured state updated
    const tasks = (view.values.tasks as any[]);
    expect(tasks[0].isCompleted).toBe(true);
    expect(tasks[1].isCompleted).toBe(false);
    expect(tasks[2].isCompleted).toBe(false);

    document.body.removeChild(view);
  });

  it('renders inline bold markdown (**Pro Member**) as <strong> elements in selection and action views', async () => {
    const { MarkdownView } = await import('../src/MarkdownView.js');
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.values = {
      accountTier: 'pro'
    };

    view.content = `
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

!!! upgradeAction
style: primary
---
**Upgrade Now**
!!!
    `.trim();

    // Check that radio inputs are rendered
    const radios = view.querySelectorAll('input[type="radio"]') as NodeListOf<HTMLInputElement>;
    expect(radios.length).toBe(2);
    expect(radios[0].checked).toBe(true);
    expect(radios[1].checked).toBe(false);

    // Check that **Pro Member** is rendered as <strong>Pro Member</strong>
    const strongs = view.querySelectorAll('strong');
    const strongTexts = Array.from(strongs).map(s => s.textContent);
    expect(strongTexts).toContain('Pro Member');
    expect(strongTexts).toContain('Free Tier');
    expect(strongTexts).toContain('Upgrade Now');
    expect(strongTexts.filter(s => s === 'Pro Member').length).toBe(1);
    expect(strongTexts.filter(s => s === 'Free Tier').length).toBe(1);

    // Make sure raw asterisks are not in the rendered text
    expect(view.textContent).not.toContain('**Pro Member**');
    expect(view.textContent).not.toContain('**Free Tier**');
    expect(view.textContent).not.toContain('**Upgrade Now**');

    document.body.removeChild(view);
  });

  describe('markdownPadding API & Insets (iOS Parity)', () => {
    it('applies default 16px padding via fluent .markdownPadding() method chaining', async () => {
      const { MarkdownView } = await import('../src/MarkdownView.js');
      const view = new MarkdownView();
      document.body.appendChild(view);

      const returned = view.markdownPadding();
      expect(returned).toBe(view); // Fluent chainable
      expect(view.style.padding).toBe('16px');
      expect(view.style.getPropertyValue('--mdui-container-padding')).toBe('16px');
      expect(view.classList.contains('mdui-padded')).toBe(true);
      expect(view.getAttribute('markdown-padding')).toBe('16px');

      document.body.removeChild(view);
    });

    it('supports custom numeric and string padding values', async () => {
      const { MarkdownView } = await import('../src/MarkdownView.js');
      const view = new MarkdownView();
      document.body.appendChild(view);

      view.markdownPadding(24);
      expect(view.style.padding).toBe('24px');
      expect(view.style.getPropertyValue('--mdui-container-padding')).toBe('24px');

      view.markdownPadding('20px 32px');
      expect(view.style.padding).toBe('20px 32px');
      expect(view.style.getPropertyValue('--mdui-container-padding')).toBe('20px 32px');

      document.body.removeChild(view);
    });

    it('supports EdgeInsets object format matching iOS EdgeInsets(top, leading, bottom, trailing)', async () => {
      const { MarkdownView } = await import('../src/MarkdownView.js');
      const view = new MarkdownView();
      document.body.appendChild(view);

      view.markdownPadding({ top: 12, leading: 16, bottom: 14, trailing: 18 });
      expect(view.style.padding).toBe('12px 18px 14px 16px');
      expect(view.style.getPropertyValue('--mdui-container-padding')).toBe('12px 18px 14px 16px');

      document.body.removeChild(view);
    });

    it('parses markdown-padding and padding HTML attributes on connected and attribute change', async () => {
      const { MarkdownView } = await import('../src/MarkdownView.js');
      const view = new MarkdownView();
      view.setAttribute('markdown-padding', '20px');
      document.body.appendChild(view);

      expect(view.style.padding).toBe('20px');
      expect(view.classList.contains('mdui-padded')).toBe(true);

      // Change attribute
      view.setAttribute('markdown-padding', '28px');
      expect(view.style.padding).toBe('28px');

      // Disable padding
      view.setAttribute('markdown-padding', 'false');
      expect(view.style.padding).toBe('');
      expect(view.classList.contains('mdui-padded')).toBe(false);

      document.body.removeChild(view);
    });
  });

  it('renders full inline typography scale including .title2, .largeTitle, .title3, .callout, .caption2', () => {
    const parser = new MarkdownSAXParser();
    const md = '{.largeTitle}Hero{} {.title2} how to do it {} {.title3}Sub{} {.callout}Callout{} {.caption2}Tiny{}';
    const blocks = parser.parseToBlocks(md);

    const container = document.createElement('div');
    for (const block of blocks) {
      container.appendChild(
        MarkdownBlockView.renderBlock({
          block,
          state: {},
          onStateChange: () => {},
          onAction: () => {}
        })
      );
    }

    const title2El = container.querySelector('.mdui-font-title2') as HTMLElement;
    expect(title2El).not.toBeNull();
    expect(title2El.style.fontSize).toContain('1.25rem');
    expect(title2El.style.fontWeight).toContain('600');

    const largeTitleEl = container.querySelector('.mdui-font-largetitle') as HTMLElement;
    expect(largeTitleEl).not.toBeNull();
    expect(largeTitleEl.style.fontSize).toContain('2rem');

    const caption2El = container.querySelector('.mdui-font-caption2') as HTMLElement;
    expect(caption2El).not.toBeNull();
    expect(caption2El.style.fontSize).toContain('0.6875rem');
  });
});


