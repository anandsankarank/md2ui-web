// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  MarkdownSAXParser,
  MarkdownValidationEngine,
  TemplateInterpolator,
  MarkdownRuleExprParser,
  evaluateRuleExpr,
  createSafeRegExp
} from '@a-mdui/core';
import { MarkdownView } from '../src/MarkdownView.js';
import { MarkdownBlockView } from '../src/components/MarkdownBlockView.js';
import { MarkdownCustomStyleRegistry } from '../src/custom/MarkdownCustomStyleRegistry.js';

describe('Architectural Gap Parity Tests (Web)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe('1. Standalone /// Document Validation Rules & Automatic email/phone Type Validation', () => {
    it('evaluates standalone /// rules stored in __rules__ or passed via documentRules in validateAll and validateForm', () => {
      const md = `
??? email: text
label: Email

??? age: number
label: Age

/// email: empty -> "Email cannot be blank"
/// age < 18 -> "Must be at least 18"
`.trim();

      const parser = new MarkdownSAXParser();
      const blocks = parser.parseToBlocks(md);
      const vars = parser.getVariables();
      const rules = vars['__rules__'] as Record<string, string[]>;
      expect(rules).toBeDefined();
      expect(rules.email).toBeDefined();
      expect(rules.age).toBeDefined();

      // Failing state
      const resFail = MarkdownValidationEngine.validateAll(
        blocks,
        { email: '', age: 16, __rules__: rules }
      );
      expect(resFail.valid).toBe(false);
      expect(resFail.errors.email).toBe('Email cannot be blank');
      expect(resFail.errors.age).toBe('Must be at least 18');

      // Passing state
      const resPass = MarkdownValidationEngine.validateAll(
        blocks,
        { email: 'alice@example.com', age: 21 },
        rules
      );
      expect(resPass.valid).toBe(true);
    });

    it('validates standalone /// rules in MarkdownView.validateForm()', () => {
      const el = new MarkdownView();
      el.content = `
??? username: text
label: Username

/// username: length < 4 -> "Username too short"
`.trim();
      el.values = { username: 'abc' };
      const res = el.validateForm();
      expect(res.valid).toBe(false);
      expect(res.errors.username).toBe('Username too short');

      el.values = { username: 'abcd' };
      const res2 = el.validateForm();
      expect(res2.valid).toBe(true);
    });

    it('automatically validates email and phone format on non-empty email and phone inputs', () => {
      const md = `
??? userEmail: email
label: Email

??? userPhone: phone
label: Phone
`.trim();
      const parser = new MarkdownSAXParser();
      const blocks = parser.parseToBlocks(md);

      // Invalid email & phone
      const invalidRes = MarkdownValidationEngine.validateAll(blocks, {
        userEmail: 'not-an-email',
        userPhone: '123'
      });
      expect(invalidRes.valid).toBe(false);
      expect(invalidRes.errors.userEmail).toBeDefined();
      expect(invalidRes.errors.userPhone).toBeDefined();

      // Valid email & phone
      const validRes = MarkdownValidationEngine.validateAll(blocks, {
        userEmail: 'user@domain.com',
        userPhone: '+1 (555) 234-5678'
      });
      expect(validRes.valid).toBe(true);
    });
  });

  describe('2. Comments Inside Fenced Code Blocks & // Line Comments', () => {
    it('preserves <!-- ... --> and // lines inside fenced code blocks without stripping', () => {
      const md = [
        '// Top-level line comment that should be stripped',
        '<!-- HTML comment that should be stripped -->',
        'Visible text <!-- inline comment --> with trailing text',
        '```html',
        '<!-- Inside code fence: must be preserved -->',
        '// JS comment inside code fence: must be preserved',
        '<div>Hello</div>',
        '```',
        '/// ruleField: ruleField != "" -> "Validation rule must NOT be stripped"'
      ].join('\n');

      const parser = new MarkdownSAXParser();
      const blocks = parser.parseToBlocks(md);

      const paragraph = blocks.find(b => b.kind === 'paragraph');
      expect(paragraph).toBeDefined();
      expect(paragraph!.rawText).toBe('Visible text  with trailing text');

      const codeBlock = blocks.find(b => b.kind === 'codeBlock');
      expect(codeBlock).toBeDefined();
      expect(codeBlock!.rawText).toContain('<!-- Inside code fence: must be preserved -->');
      expect(codeBlock!.rawText).toContain('// JS comment inside code fence: must be preserved');

      const rules = parser.getVariables()['__rules__'] as Record<string, string[]>;
      expect(rules).toBeDefined();
      expect(rules.ruleField).toBeDefined();
    });
  });

  describe('3. Group Syntax, Charts, Loops, Switch Separator, and Accordion Frontmatter', () => {
    it('supports single-line ::: spacer <height> without opening an unclosed group', () => {
      const md = `
### Before Spacer
::: spacer 24
### After Spacer
`.trim();

      const parser = new MarkdownSAXParser();
      const blocks = parser.parseToBlocks(md);
      expect(blocks.length).toBe(3);
      expect(blocks[0].kind).toBe('heading');
      expect(blocks[1].kind).toBe('group');
      expect(blocks[1].group?.style).toBe('spacer');
      expect(blocks[1].group?.attributes?.height).toBe('24');
      expect(blocks[2].kind).toBe('heading');
    });

    it('splits single-line ::: card | ... only on top-level | outside {{ ... }}, links, and quotes, and preserves fence attributes', () => {
      const md = `::: card if: isVisible id: summary-card | **Status**: {{status || "Active"}} | [View | Details](action:open) :::`;
      const parser = new MarkdownSAXParser();
      const blocks = parser.parseToBlocks(md);
      expect(blocks.length).toBe(1);
      expect(blocks[0].kind).toBe('group');
      expect(blocks[0].group?.attributes?.if).toBe('isVisible');
      expect(blocks[0].group?.attributes?.id).toBe('summary-card');
      expect(blocks[0].children?.length).toBe(2);
    });

    it('splits compound group styles on both + and ,', () => {
      const md = `
::: card, elevated, grid(2)
#### Cell 1
#### Cell 2
:::
`.trim();
      const parser = new MarkdownSAXParser();
      const blocks = parser.parseToBlocks(md);
      expect(blocks[0].group?.compoundStyles).toEqual(['card', 'elevated', 'grid']);
      expect(blocks[0].group?.attributes?.columns).toBe('2');
    });

    it('renders bare ::: chart as bar chart and supports multi-column multi-series table rows', () => {
      const md = `
::: chart
#### Quarterly Revenue
| Quarter | 2025 | 2026 |
| :--- | ---: | ---: |
| Q1 | $120 | $150 |
| Q2 | $140 | $180 |
:::
`.trim();
      const parser = new MarkdownSAXParser();
      const blocks = parser.parseToBlocks(md);
      const el = MarkdownBlockView.renderBlock({
        block: blocks[0],
        state: {},
        onStateChange: () => {},
        onAction: () => {}
      });
      expect(el.classList.contains('mdui-chart-card')).toBe(true);
      expect(el.querySelector('.mdui-chart-multibar')).not.toBeNull();
    });

    it('differentiates solid piechart vs hollow donutchart SVG slice paths', () => {
      const pieMd = `
::: pieChart
| Slice | Value |
| :--- | ---: |
| A | 60 |
| B | 40 |
:::
`.trim();
      const donutMd = `
::: donutChart
| Slice | Value |
| :--- | ---: |
| A | 60 |
| B | 40 |
:::
`.trim();
      const parser = new MarkdownSAXParser();
      const pieEl = MarkdownBlockView.renderBlock({
        block: parser.parseToBlocks(pieMd)[0],
        state: {},
        onStateChange: () => {},
        onAction: () => {}
      });
      const donutEl = MarkdownBlockView.renderBlock({
        block: parser.parseToBlocks(donutMd)[0],
        state: {},
        onStateChange: () => {},
        onAction: () => {}
      });

      const piePathD = pieEl.querySelector('.mdui-donut-slice')?.getAttribute('d') || '';
      const donutPathD = donutEl.querySelector('.mdui-donut-slice')?.getAttribute('d') || '';
      // Solid pie chart path starts at center M 90 90 L ...
      expect(piePathD.startsWith('M 90 90 L')).toBe(true);
      // Hollow donut chart path has inner arc A 45 45
      expect(donutPathD).toContain('A 45 45');
    });

    it('spreads object properties into loop scope for unaliased ~~~ items loops', () => {
      const md = `
~~~ items
- **{{title}}**: {{price}}
~~~
`.trim();
      const parser = new MarkdownSAXParser();
      const blocks = parser.parseToBlocks(md);
      const el = MarkdownBlockView.renderBlock({
        block: blocks[0],
        state: {
          items: [
            { title: 'Pro Plan', price: '$29' },
            { title: 'Team Plan', price: '$79' }
          ]
        },
        onStateChange: () => {},
        onAction: () => {}
      });
      expect(el.textContent).toContain('Pro Plan: $29');
      expect(el.textContent).toContain('Team Plan: $79');
    });

    it('consumes --- separator inside ||| switch cases and supports bracket shorthand [2s -> ready]', () => {
      const md = `
||| switch: status
||| case: loading
[2s -> ready]
announce: Loading data
---
Loading in progress...
||| case: ready
---
Ready!
|||
`.trim();
      const parser = new MarkdownSAXParser();
      const blocks = parser.parseToBlocks(md);
      expect(blocks.length).toBe(1);
      const switchBlock = blocks[0];
      expect(switchBlock.switchCases?.length).toBe(2);
      expect(switchBlock.switchCases?.[0].after).toBe('2s -> ready');
      // Ensure --- inside switch case was consumed and not parsed as a divider block
      const hasDivider = switchBlock.switchCases?.[0].children.some(c => c.kind === 'divider');
      expect(hasDivider).toBe(false);
    });

    it('sets accordionStyle = showMore when style: showMore is parsed in accordion frontmatter', () => {
      const md = `
^^^ details: Details
style: showMore
---
Summary preview
vvv
Hidden details content
^^^
`.trim();
      const parser = new MarkdownSAXParser();
      const blocks = parser.parseToBlocks(md);
      expect(blocks[0].kind).toBe('accordion');
      expect(blocks[0].accordionStyle).toBe('showMore');
    });
  });

  describe('4. Live 1-Second Ticker for countdown & relativeTime Interpolations', () => {
    it('registers a 1-second timer when markdown contains countdown or relativeTime and cleans up on clearTimers()', () => {
      vi.useFakeTimers();
      const el = new MarkdownView();
      el.content = `Launch in {{launchDate||countdown}}`;
      expect(el.activeTimers.length).toBe(1);

      el.clearTimers();
      expect(el.activeTimers.length).toBe(0);
    });
  });

  describe('5. Inline Semantic Style Tokens (No Raw #hex), Array insert Empty Guard, CSS Clamping, & Registry clear()', () => {
    it('disallows raw {#hex}text{} and supports semantic color, .bold, .semibold, .italic, .caption, .footnote, .subheadline, and bg:<token>', () => {
      const md = `{#ff5500}HexBlocked{} and {brand}BrandColor{} and {.bold, .italic, .caption, bg:surface}StyledSpan{}`;
      const parser = new MarkdownSAXParser();
      const blocks = parser.parseToBlocks(md);
      const el = MarkdownBlockView.renderBlock({
        block: blocks[0],
        state: {},
        onStateChange: () => {},
        onAction: () => {}
      });

      const spans = el.querySelectorAll('.mdui-custom-style');
      expect(spans.length).toBe(2);
      expect((spans[0] as HTMLElement).style.color).toContain('var(--mdui-color-brand');
      expect((spans[1] as HTMLElement).style.fontWeight).toContain('700');
      expect((spans[1] as HTMLElement).style.fontStyle).toBe('italic');
      expect((spans[1] as HTMLElement).style.fontSize).toContain('0.75rem');
      expect((spans[1] as HTMLElement).style.backgroundColor).toContain('var(--mdui-color-surface');
    });

    it('rejects empty string or object with empty title/name in array insert actions', () => {
      const el = new MarkdownView();
      el.content = `
[Add Empty](action:insert:tasks={title: newTaskTitle})
[Add Valid](action:insert:tasks={title: validTitle})
`.trim();
      el.values = {
        tasks: [{ title: 'Existing' }],
        newTaskTitle: '   ',
        validTitle: 'Ship Release'
      };

      const buttons = el.querySelectorAll('button');
      expect(buttons.length).toBe(2);

      // Clicking Add Empty should not insert into tasks
      (buttons[0] as HTMLButtonElement).click();
      expect((el.values.tasks as any[]).length).toBe(1);

      // Clicking Add Valid should insert into tasks
      (buttons[1] as HTMLButtonElement).click();
      expect((el.values.tasks as any[]).length).toBe(2);
      expect((el.values.tasks as any[])[1].title).toBe('Ship Release');
    });

    it('includes .mdui-grid .mdui-h2 responsive clamping rule in components.css', () => {
      const cssPath = path.resolve(__dirname, '../src/styles/components.css');
      const css = fs.readFileSync(cssPath, 'utf-8');
      expect(css).toContain('.mdui-grid .mdui-h2');
      expect(css).toContain('clamp(1.25rem, 4.5vw, 1.65rem)');
      expect(css).toContain('overflow-wrap: anywhere');
    });

    it('supports clear() on MarkdownCustomStyleRegistry and built-in element overrides', () => {
      const registry = new MarkdownCustomStyleRegistry();
      const dummyRenderer = () => '<div>Custom</div>';
      registry.register('myStyle', dummyRenderer);
      registry.override('heading', dummyRenderer);

      expect(registry.getRenderer('myStyle')).toBe(dummyRenderer);
      expect(registry.getOverride('heading')).toBe(dummyRenderer);

      registry.clear();
      expect(registry.getRenderer('myStyle')).toBeUndefined();
      expect(registry.getOverride('heading')).toBeUndefined();
    });
  });

  describe('6. Claude Cross-Platform Architecture Gap Review & Shared Conformance Suite', () => {
    it('executes all shared conformance fixtures from spec/conformance/shared-conformance-fixtures.json', () => {
      const fixturePath = path.resolve(__dirname, '../../../../../spec/conformance/shared-conformance-fixtures.json');
      const fixtures = JSON.parse(fs.readFileSync(fixturePath, 'utf-8'));

      for (const tc of fixtures.interpolationCases) {
        const actual = TemplateInterpolator.interpolate(tc.template, tc.state);
        if (tc.expected !== undefined) {
          expect(actual, `Interpolation fixture ${tc.id}`).toBe(tc.expected);
        }
        if (tc.expectedContains !== undefined) {
          expect(actual, `Interpolation fixture ${tc.id}`).toContain(tc.expectedContains);
        }
      }

      for (const tc of fixtures.ruleCases) {
        const parsed = MarkdownRuleExprParser.parse(tc.expr);
        // In MarkdownUI validation, rule expression evaluating to false means PASS (no error) and true means FAIL (rule triggered)
        const passEval = evaluateRuleExpr(parsed, tc.passState);
        expect(passEval, `RuleExpr fixture ${tc.id} passState`).toBe(false);
        const failEval = evaluateRuleExpr(parsed, tc.failState);
        expect(failEval, `RuleExpr fixture ${tc.id} failState`).toBe(true);
      }

      for (const tc of fixtures.activeBranchValidationCases) {
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(tc.markdown);
        const hiddenRes = MarkdownValidationEngine.validateAll(blocks, tc.stateWhenHidden);
        expect(Object.keys(hiddenRes.errors).sort(), `ActiveBranch fixture ${tc.id} hidden`).toEqual(tc.expectedErrorFieldsWhenHidden.sort());

        const visibleRes = MarkdownValidationEngine.validateAll(blocks, tc.stateWhenVisible);
        expect(Object.keys(visibleRes.errors).sort(), `ActiveBranch fixture ${tc.id} visible`).toEqual(tc.expectedErrorFieldsWhenVisible.sort());
      }
    });

    it('produces deterministic fallback IDs across repeated parses of identical markdown (Item #4)', () => {
      const md = `
::: card
??? text
[Click](action:doWork)
:::
`.trim();
      const parser = new MarkdownSAXParser();
      const firstPass = parser.parseToBlocks(md);
      const secondPass = parser.parseToBlocks(md);

      expect(firstPass[0].id).toBe(secondPass[0].id);
      expect(firstPass[0].children?.[0].id).toBe(secondPass[0].children?.[0].id);
      expect(firstPass[0].children?.[0].input?.id).toBe(secondPass[0].children?.[0].input?.id);
    });

    it('supports numeric-seconds countdown, relativeTime just now & future dates, and balanced brace interpolation (Items #8, #9, #11)', () => {
      const state: Record<string, unknown> = {
        timerSec: 300,
        recentIso: new Date(Date.now() - 2000).toISOString(),
        futureIso: new Date(Date.now() + 120000).toISOString(),
        amount: 42
      };

      const countdownStr = TemplateInterpolator.interpolate('{{timerSec||countdown}}', state);
      expect(countdownStr).toMatch(/^0[45]:\d{2}$/);

      const justNowStr = TemplateInterpolator.interpolate('{{recentIso||relativeTime}}', state);
      expect(justNowStr).toBe('just now');

      const futureStr = TemplateInterpolator.interpolate('{{futureIso||relativeTime}}', state);
      expect(futureStr).toMatch(/^in \d+[smhd]$/);

      const styledCurrency = TemplateInterpolator.interpolate('Total: {{amount||currency}{.bold}}', state);
      expect(styledCurrency).toBe('Total: $42.00');
    });

    it('recovers unclosed fences at EOF via handler finalize() (Item #15)', () => {
      const md = `
::: card
#### Unclosed Card Heading
\`\`\`ts
const x = 1;
`.trim();
      const parser = new MarkdownSAXParser();
      const blocks = parser.parseToBlocks(md);
      expect(blocks.length).toBe(1);
      expect(blocks[0].kind).toBe('group');
      expect(blocks[0].children?.length).toBe(2);
      expect(blocks[0].children?.[1].kind).toBe('codeBlock');
      expect(blocks[0].children?.[1].rawText).toContain('const x = 1;');
    });

    it('guards against catastrophic backtracking regexes via createSafeRegExp (Item #18)', () => {
      const unsafe = createSafeRegExp('(a+)+$');
      expect(unsafe.test('aaaaaaaaaaaaaaaaaaaaaaaaaaaa!')).toBe(false);
    });

    it('emits telemetry events on action click and accordion toggle (Section 4)', () => {
      const view = new MarkdownView();
      document.body.appendChild(view);
      view.content = `
^^^ faq: FAQ
Summary
vvv
Expanded body
^^^

[Run Action](action:ping)
`.trim();

      const telemetryEvents: any[] = [];
      view.addEventListener('telemetry', (e: Event) => {
        telemetryEvents.push((e as CustomEvent).detail);
      });

      const accTrigger = view.querySelector('.mdui-accordion-trigger') as HTMLButtonElement;
      accTrigger.click();

      const actionBtn = view.querySelector('button.mdui-action-btn') as HTMLButtonElement;
      actionBtn.click();

      expect(telemetryEvents.length).toBe(2);
      expect(telemetryEvents[0]).toEqual({ component: 'accordion', action: 'expand', id: 'faq' });
      expect(telemetryEvents[1]).toEqual({ component: 'action', action: 'click', id: 'ping' });

      document.body.removeChild(view);
    });
  });
});
