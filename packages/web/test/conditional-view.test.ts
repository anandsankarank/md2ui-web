// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { MarkdownSAXParser } from '@a-mdui/core';
import { MarkdownView } from '../src/MarkdownView.js';
import { MarkdownBlockView } from '../src/components/MarkdownBlockView.js';
import { defaultTheme } from '../src/styles/themes.js';

describe('Conditional Views (|||)', () => {
  it('correctly parses and renders AlbumSample.mdui conditional views with all filters selected', () => {
    const filePath = fs.existsSync(path.resolve(__dirname, '../../../apps/demo/mdui/AlbumSample.mdui'))
      ? path.resolve(__dirname, '../../../apps/demo/mdui/AlbumSample.mdui')
      : path.resolve(__dirname, '../../../../../samples/mdui/AlbumSample.mdui');
    const content = fs.readFileSync(filePath, 'utf8');

    const view = new MarkdownView();
    document.body.appendChild(view);
    view.content = content;

    // Initially, @albumFilter has all 4 members
    // 1. Grid should be rendered
    const grid = view.querySelector('.mdui-grid');
    expect(grid).not.toBeNull();

    // 2. All 16 albums should be rendered inside cards
    const albumTitles = Array.from(view.querySelectorAll('h3')).map(h => h.textContent?.trim());
    expect(albumTitles).toContain('Abbey Road');
    expect(albumTitles).toContain('Thriller');
    expect(albumTitles).toContain('Nevermind');
    expect(albumTitles).toContain('1989');
    expect(albumTitles).toContain('The Blueprint');
    expect(albumTitles).toContain('Kind of Blue');

    // 3. Fallback "No Albums Selected" should NOT be rendered
    expect(albumTitles).not.toContain('No Albums Selected');

    document.body.removeChild(view);
  });

  it('correctly filters albums when albumFilter is set to a single member in AlbumSample.mdui', () => {
    const filePath = fs.existsSync(path.resolve(__dirname, '../../../apps/demo/mdui/AlbumSample.mdui'))
      ? path.resolve(__dirname, '../../../apps/demo/mdui/AlbumSample.mdui')
      : path.resolve(__dirname, '../../../../../samples/mdui/AlbumSample.mdui');
    const content = fs.readFileSync(filePath, 'utf8');

    const view = new MarkdownView();
    document.body.appendChild(view);
    view.content = content;

    // Set filter to only Alex
    view.values = {
      albumFilter: ['filterAlex']
    };

    const albumTitles = Array.from(view.querySelectorAll('h3')).map(h => h.textContent?.trim());

    // Alex loves: Thriller, Back in Black, The Blueprint, Purple Rain, To Pimp a Butterfly,
    // Led Zeppelin IV, London Calling, OK Computer, Graceland, Automatic for the People
    expect(albumTitles).toContain('Thriller');
    expect(albumTitles).toContain('The Blueprint');
    expect(albumTitles).toContain('OK Computer');

    // Alex does NOT love: Nevermind (John only), 1989 (Jane only), Kind of Blue (Sam only), Pet Sounds (Jane, Sam)
    expect(albumTitles).not.toContain('Nevermind');
    expect(albumTitles).not.toContain('1989');
    expect(albumTitles).not.toContain('Kind of Blue');
    expect(albumTitles).not.toContain('Pet Sounds');

    // Fallback should NOT be rendered
    expect(albumTitles).not.toContain('No Albums Selected');

    document.body.removeChild(view);
  });

  it('renders the else branch when albumFilter is empty in AlbumSample.mdui', () => {
    const filePath = fs.existsSync(path.resolve(__dirname, '../../../apps/demo/mdui/AlbumSample.mdui'))
      ? path.resolve(__dirname, '../../../apps/demo/mdui/AlbumSample.mdui')
      : path.resolve(__dirname, '../../../../../samples/mdui/AlbumSample.mdui');
    const content = fs.readFileSync(filePath, 'utf8');

    const view = new MarkdownView();
    document.body.appendChild(view);
    view.content = content;

    // Deselect all members
    view.values = {
      albumFilter: []
    };

    const albumTitles = Array.from(view.querySelectorAll('h3')).map(h => h.textContent?.trim());

    // Fallback neutralCard "No Albums Selected" MUST be rendered
    expect(albumTitles).toContain('No Albums Selected');
    expect(view.textContent).toContain('Select at least one family member above to view their favorite albums.');

    // No album cards should be rendered
    expect(albumTitles).not.toContain('Abbey Road');
    expect(albumTitles).not.toContain('Thriller');
    expect(albumTitles).not.toContain('Nevermind');

    document.body.removeChild(view);
  });

  it('supports nested conditionals and else branches in standalone MDUI', () => {
    const mdui = `
||| showOuter
::: card
### Outer True
||| showInner
#### Inner True
else:
#### Inner Else
|||
:::
else:
::: neutralCard
### Outer Else
:::
|||
`.trim();

    const parser = new MarkdownSAXParser();
    const blocks = parser.parseToBlocks(mdui);

    expect(blocks.length).toBe(1);
    const outer = blocks[0];
    expect(outer.kind).toBe('conditional');
    expect(outer.children?.length).toBe(1);
    expect(outer.elseChildren?.length).toBe(1);

    // Inner conditional
    const outerCard = outer.children![0];
    expect(outerCard.kind).toBe('group');
    const innerCond = outerCard.children?.find(c => c.kind === 'conditional');
    expect(innerCond).toBeDefined();
    expect(innerCond?.children?.length).toBe(1);
    expect(innerCond?.elseChildren?.length).toBe(1);

    // Test render with outer=true, inner=false
    const el = document.createElement('div');
    el.appendChild(MarkdownBlockView.renderBlock({
      block: outer,
      state: { showOuter: true, showInner: false },
      onStateChange: () => {},
      onAction: () => {},
      theme: defaultTheme
    }));

    expect(el.textContent).toContain('Outer True');
    expect(el.textContent).toContain('Inner Else');
    expect(el.textContent).not.toContain('Inner True');
    expect(el.textContent).not.toContain('Outer Else');

    // Test render with outer=false
    const el2 = document.createElement('div');
    el2.appendChild(MarkdownBlockView.renderBlock({
      block: outer,
      state: { showOuter: false, showInner: true },
      onStateChange: () => {},
      onAction: () => {},
      theme: defaultTheme
    }));

    expect(el2.textContent).toContain('Outer Else');
    expect(el2.textContent).not.toContain('Outer True');
    expect(el2.textContent).not.toContain('Inner True');
  });

  it('treats else: outside of any conditional as regular text according to SYNTAX.md', () => {
    const mdui = `
### Standalone Header
else:
Some other text
`.trim();

    const parser = new MarkdownSAXParser();
    const blocks = parser.parseToBlocks(mdui);

    const paragraph = blocks.find(b => b.kind === 'paragraph');
    expect(paragraph).toBeDefined();
    expect(paragraph?.rawText).toContain('else:');
  });
});
