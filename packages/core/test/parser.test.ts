import { describe, it, expect } from 'vitest';
import { MarkdownSAXParser } from '../src/parser/MarkdownSAXParser.js';
import { MarkdownRuleExprParser } from '../src/parser/MarkdownRuleExprParser.js';
import { evaluateRuleExpr } from '../src/entity/MarkdownRuleExpr.js';
import { TemplateInterpolator } from '../src/utility/TemplateInterpolator.js';
import { MarkdownMetricDeltaParser } from '../src/entity/MarkdownMetricDelta.js';

describe('MarkdownSAXParser & @a-mdui/core', () => {
  const parser = new MarkdownSAXParser();

  it('parses ATX headings and Metric KPI delta indicators', () => {
    const md = `
# Main Dashboard
### $128,450 {+14.2%}
### 1.18% {-0.4% good}
### 4.8% {+1.2% bad}
### 99.98% {neutral}
    `.trim();

    const blocks = parser.parseToBlocks(md);
    expect(blocks.length).toBe(5);

    expect(blocks[0].kind).toBe('heading');
    expect(blocks[0].level).toBe(1);

    expect(blocks[1].kind).toBe('metric');
    expect(blocks[1].metric?.numeral).toBe('$128,450');
    expect(blocks[1].metric?.delta).toBe('+14.2%');
    expect(blocks[1].metric?.arrow).toBe('↑');
    expect(blocks[1].metric?.sentiment).toBe('positive');
    expect(blocks[1].metric?.badgeStyle).toBe('success');

    expect(blocks[2].kind).toBe('metric');
    expect(blocks[2].metric?.arrow).toBe('↓');
    expect(blocks[2].metric?.sentiment).toBe('positive'); // inverted 'good'

    expect(blocks[3].kind).toBe('metric');
    expect(blocks[3].metric?.arrow).toBe('↑');
    expect(blocks[3].metric?.sentiment).toBe('negative'); // inverted 'bad'

    expect(blocks[4].kind).toBe('metric');
    expect(blocks[4].metric?.arrow).toBe('→');
    expect(blocks[4].metric?.sentiment).toBe('neutral');
  });

  it('parses single-line action rows with spacers (...) and equal split (=)', () => {
    const md = `
[Cancel](action:cancel){ghost} ... [Confirm](action:confirm){primary}
[Decline](action:decline) = [Accept](action:accept){primary}
[Submit](action:submit){primary}
    `.trim();

    const blocks = parser.parseToBlocks(md);
    expect(blocks.length).toBe(3);

    // Block 0: actionRow with spacer
    expect(blocks[0].kind).toBe('actionRow');
    expect(blocks[0].children?.some(c => c.kind === 'actionSpacer')).toBe(true);

    // Block 1: actionRow with equal split
    expect(blocks[1].kind).toBe('actionRow');
    expect(blocks[1].attributes?.isEqualSplit).toBe(true);

    // Block 2: standalone single action
    expect(blocks[2].kind).toBe('action');
    expect(blocks[2].action?.label).toBe('Submit');
    expect(blocks[2].action?.style).toBe('primary');
  });

  it('parses single-line and multi-line form controls', () => {
    const md = `
??? text "Full Name" placeholder="Jane Doe" required
??? userEmail: email "Work Email"
??? number "Quantity" min=1 max=99 default=1
??? toggle "Push Notifications" default=true
??? license "Driver License" disabled:!hasLicense
    `.trim();

    const blocks = parser.parseToBlocks(md);
    expect(blocks.length).toBe(5);

    expect(blocks[0].kind).toBe('input');
    expect(blocks[0].input?.typeOf).toBe('text');
    expect(blocks[0].input?.label).toBe('Full Name');
    expect(blocks[0].input?.placeholder).toBe('Jane Doe');
    expect(blocks[0].input?.required).toBe(true);

    expect(blocks[1].input?.id).toBe('userEmail');
    expect(blocks[1].input?.typeOf).toBe('email');

    expect(blocks[2].input?.min).toBe(1);
    expect(blocks[2].input?.max).toBe(99);
    expect(blocks[2].input?.defaultValue).toBe(1);

    expect(blocks[3].input?.typeOf).toBe('toggle');
    expect(blocks[3].input?.defaultValue).toBe(true);

    expect(blocks[4].input?.disabledExpr).toBe('!hasLicense');
  });

  it('parses compound groups and anonymous containers', () => {
    const md = `
::: card+row
[Back](action:back)
[Next](action:next){primary}
:::

::: grid
::: card
### Card 1
:::
::: card
### Card 2
:::
:::
    `.trim();

    const blocks = parser.parseToBlocks(md);
    expect(blocks.length).toBe(2);

    expect(blocks[0].kind).toBe('group');
    expect(blocks[0].group?.compoundStyles).toEqual(['card', 'row']);

    expect(blocks[1].kind).toBe('group');
    expect(blocks[1].group?.style).toBe('grid');
    expect(blocks[1].children?.length).toBe(2);
  });

  it('evaluates rule expressions accurately', () => {
    const expr1 = MarkdownRuleExprParser.parse('isPro and tier in [gold, platinum]');
    expect(evaluateRuleExpr(expr1, { isPro: true, tier: 'gold' })).toBe(true);
    expect(evaluateRuleExpr(expr1, { isPro: true, tier: 'silver' })).toBe(false);
    expect(evaluateRuleExpr(expr1, { isPro: false, tier: 'gold' })).toBe(false);

    const expr2 = MarkdownRuleExprParser.parse('!isLoading');
    expect(evaluateRuleExpr(expr2, { isLoading: false })).toBe(true);
    expect(evaluateRuleExpr(expr2, { isLoading: true })).toBe(false);

    const expr3 = MarkdownRuleExprParser.parse('age >= 18');
    expect(evaluateRuleExpr(expr3, { age: 20 })).toBe(true);
    expect(evaluateRuleExpr(expr3, { age: 16 })).toBe(false);
  });

  it('evaluates template interpolations and filters', () => {
    const state = {
      price: 49.99,
      qty: 2,
      user: { name: 'Alice' }
    };

    const text1 = TemplateInterpolator.interpolate('Hello, {{user.name}}!', state);
    expect(text1).toBe('Hello, Alice!');

    const text2 = TemplateInterpolator.interpolate('Hello, {{missing.user | Guest}}!', state);
    expect(text2).toBe('Hello, Guest!');

    const text3 = TemplateInterpolator.interpolate('Total: {{price * qty | currency}}', state);
    expect(text3).toBe('Total: $99.98');
  });

  it('parses custom style spans and inline formatting', () => {
    const md = 'Hello **bold** and *italic* and {red}red text{} and {.title,blue}large blue text{} and {.title2}section heading{}!';
    const blocks = parser.parseToBlocks(md);
    expect(blocks.length).toBe(1);
    expect(blocks[0].spans?.some(s => s.type === 'bold')).toBe(true);
    expect(blocks[0].spans?.some(s => s.type === 'italic')).toBe(true);
    expect(blocks[0].spans?.some(s => s.type === 'customStyle' && s.colorName === 'red')).toBe(true);
    expect(blocks[0].spans?.some(s => s.type === 'customStyle' && s.fontStyle === 'title' && s.colorName === 'blue')).toBe(true);
    expect(blocks[0].spans?.some(s => s.type === 'customStyle' && s.fontStyle === 'title2')).toBe(true);
  });

  it('rejects hardcoded hex/rgb/hsl color literals in inline custom style spans', () => {
    const md = '{#38bdf8}hex{} {rgb(255,0,0)}rgb{} {hsl(120,50%,50%)}hsl{} {.title2, #38bdf8}mixed{}';
    const blocks = parser.parseToBlocks(md);
    const customSpans = blocks[0].spans?.filter(s => s.type === 'customStyle') ?? [];
    // Pure hex/rgb/hsl spans are not treated as styled spans; mixed keeps only .title2 and drops #hex
    expect(customSpans.length).toBe(1);
    expect(customSpans[0].fontStyle).toBe('title2');
    expect(customSpans[0].colorName).toBeUndefined();
  });

  it('parses strict pipe tables', () => {
    const md = `
| Feature | Basic | Pro |
| :--- | :---: | ---: |
| Storage | 10GB | 100GB |
| Users | 1 | Unlimited |
    `.trim();

    const blocks = parser.parseToBlocks(md);
    expect(blocks.length).toBe(1);
    expect(blocks[0].kind).toBe('table');
    expect(blocks[0].children?.length).toBe(3); // header row + 2 data rows
  });

  it('correctly parses container conditions with spaces (e.g. ::: card if: selectedMilestone)', () => {
    const md = `
::: card if: selectedMilestone
#### Milestone: {{selectedMilestone}}
Status: {{selectedPercent}}%
:::

::: card if: "totalTasks > 0"
Active tasks
:::

::: card unless: isGuest
Welcome member
:::
    `.trim();

    const blocks = parser.parseToBlocks(md);
    expect(blocks.length).toBe(3);

    expect(blocks[0].kind).toBe('group');
    expect(blocks[0].group?.condition).toBe('selectedMilestone');
    expect(blocks[0].condition).toBe('selectedMilestone');

    expect(blocks[1].kind).toBe('group');
    expect(blocks[1].group?.condition).toBe('totalTasks > 0');
    expect(blocks[1].condition).toBe('totalTasks > 0');

    expect(blocks[2].kind).toBe('group');
    expect(blocks[2].group?.condition).toBe('!(isGuest)');
    expect(blocks[2].condition).toBe('!(isGuest)');
  });

  it('preserves ISO dates, hyphenated slugs, and quoted parens in @var declarations', () => {
    const md = `
@dob(1979-06-21)
@taskId(task-1)
@note("hello (world)")
@price(10)
@qty(3)
@total(price * qty)
    `.trim();

    const p = new MarkdownSAXParser();
    p.parseToBlocks(md);
    const vars = p.getVariables();
    expect(vars.dob).toBe('1979-06-21');
    expect(vars.taskId).toBe('task-1');
    expect(vars.note).toBe('hello (world)');
    expect(vars.total).toBe(30);
  });

  it('preserves --- dividers and quoted commas in announce inside ||| switch blocks', () => {
    const md = `
||| switch orderState
case confirmed [announce: "Order confirmed, ID #123"]:
### Confirmed
---
Thanks!
|||
    `.trim();

    const blocks = parser.parseToBlocks(md);
    expect(blocks.length).toBe(1);
    expect(blocks[0].isSwitch).toBe(true);
    const branch = blocks[0].switchCases?.[0];
    expect(branch?.announce).toBe('Order confirmed, ID #123');
    expect(branch?.children.some(c => c.kind === 'divider')).toBe(true);
  });
});
