import { describe, it, expect } from 'vitest';
import { MarkdownSAXParser } from '../src/parser/MarkdownSAXParser.js';
import { MarkdownValidationEngine } from '../src/validation/MarkdownValidationEngine.js';
import { TemplateInterpolator } from '../src/utility/TemplateInterpolator.js';
import { MarkdownInput } from '../src/entity/MarkdownInput.js';

describe('Cross-Platform Parity & Conformance Suite (Web)', () => {
  const parser = new MarkdownSAXParser();

  // 1. Code Block Shielding
  it('shields markdown directives inside fenced code blocks', () => {
    const md = `
# Code Sample
\`\`\`markdown
::: card
### Not A Card
[Click](action:navigate)
:::
\`\`\`
::: card
### Real Card
:::
`.trim();

    const blocks = parser.parseToBlocks(md);
    expect(blocks.length).toBe(3);
    expect(blocks[0].kind).toBe('heading');

    // Second block is codeBlock containing verbatim directive
    expect(blocks[1].kind).toBe('codeBlock');
    expect(blocks[1].rawText).toContain('::: card');
    expect(blocks[1].rawText).toContain('[Click](action:navigate)');

    // Third block is actual card container
    expect(blocks[2].kind).toBe('group');
    expect(blocks[2].group?.style).toBe('card');
  });

  // 2. Table Cell Pipe Escaping and Inline Template Expressions
  it('escapes pipes in table cells and preserves template pipes', () => {
    const md = `
| Function | Description | Example |
| :--- | :--- | :--- |
| \`split \\| join\` | Escaped pipe \\| inside | Result \\| 1 |
| Normal | Value | {{ price \\| currency }} |
`.trim();

    const blocks = parser.parseToBlocks(md);
    const table = blocks.find(b => b.kind === 'table');
    expect(table).toBeDefined();
    // 3 rows: 1 header row + 2 data rows
    expect(table?.children?.length).toBe(3);

    // Row 1 (Header): 3 columns
    const headerRow = table?.children?.[0];
    expect(headerRow?.children?.length).toBe(3);

    // Row 2 (Data 1): Escaped pipes must not split into extra columns
    const dataRow1 = table?.children?.[1];
    expect(dataRow1?.children?.length).toBe(3);

    // Row 3 (Data 2): Template expression with pipe must remain in column 3
    const dataRow2 = table?.children?.[2];
    expect(dataRow2?.children?.length).toBe(3);
  });

  // 3. Validation Rules and Form State Validation
  it('validates form inputs against required constraints and cascading rules', () => {
    const inputs: MarkdownInput[] = [
      {
        id: 'email',
        typeOf: 'text',
        label: 'Email',
        required: 'Email is required',
        rules: [
          { expr: '!matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")', message: 'Invalid email format' }
        ]
      },
      {
        id: 'age',
        typeOf: 'number',
        label: 'Age',
        required: true,
        rules: [
          { expr: 'age < 18', message: 'Must be at least 18' }
        ]
      }
    ];

    // Empty email fails
    const stateEmpty = { email: '', age: 20 };
    const errsEmpty = MarkdownValidationEngine.validateForm(inputs, stateEmpty);
    expect(errsEmpty.valid).toBe(false);
    expect(errsEmpty.errors['email']).toBe('Email is required');

    // Invalid format fails
    const stateInvalid = { email: 'not-an-email', age: 20 };
    const errsInvalid = MarkdownValidationEngine.validateForm(inputs, stateInvalid);
    expect(errsInvalid.valid).toBe(false);
    expect(errsInvalid.errors['email']).toBe('Invalid email format');

    // Underage fails
    const stateUnderage = { email: 'test@example.com', age: 16 };
    const errsUnderage = MarkdownValidationEngine.validateForm(inputs, stateUnderage);
    expect(errsUnderage.valid).toBe(false);
    expect(errsUnderage.errors['email']).toBeUndefined();
    expect(errsUnderage.errors['age']).toBe('Must be at least 18');

    // Valid passes
    const stateValid = { email: 'test@example.com', age: 25 };
    const errsValid = MarkdownValidationEngine.validateForm(inputs, stateValid);
    expect(errsValid.valid).toBe(true);
    expect(Object.keys(errsValid.errors).length).toBe(0);
  });

  // 4. Format Filters Parity
  it('formats currencies, numbers, percentages, and lists with parity', () => {
    const state = {
      amount: 24.5,
      bigNum: 1234567.89,
      ratio: 24.5,
      items: ['Alpha', 'Beta', 'Gamma']
    };

    expect(TemplateInterpolator.interpolate('{{ amount | currency }}', state)).toBe('$24.50');
    expect(TemplateInterpolator.interpolate('{{ amount | currency:€ }}', state)).toBe('€24.50');
    expect(TemplateInterpolator.interpolate('{{ amount | currency:£ }}', state)).toBe('£24.50');
    expect(TemplateInterpolator.interpolate('{{ bigNum | number }}', state)).toBe('1,234,567.89');
    expect(TemplateInterpolator.interpolate('{{ ratio | percent }}', state)).toBe('24.5%');
    expect(TemplateInterpolator.interpolate('{{ items | list }}', state)).toBe('Alpha, Beta, Gamma');
  });

  // 5. Media Container Block (:::)
  it('parses video and audio container blocks', () => {
    const md = `
::: video
url: https://example.com/video.mp4
autoplay: true
:::
::: audio
url: https://example.com/audio.mp3
:::
`.trim();

    const blocks = parser.parseToBlocks(md);
    expect(blocks.length).toBe(2);

    expect(blocks[0].kind).toBe('media');
    expect(blocks[0].mediaType).toBe('video');
    expect(blocks[0].mediaUrl).toBe('https://example.com/video.mp4');
    expect(blocks[0].attributes?.autoplay).toBe('true');

    expect(blocks[1].kind).toBe('media');
    expect(blocks[1].mediaType).toBe('audio');
    expect(blocks[1].mediaUrl).toBe('https://example.com/audio.mp3');
  });
});
