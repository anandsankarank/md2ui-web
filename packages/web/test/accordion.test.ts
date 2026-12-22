// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { MarkdownSAXParser } from '@a-mdui/core';
import { MarkdownView } from '../src/MarkdownView.js';
import { MarkdownBlockView } from '../src/components/MarkdownBlockView.js';
import { defaultTheme } from '../src/styles/themes.js';

describe('Accordion Subsystem (^^^)', () => {
  it('correctly parses and renders the FAQ accordions in Sample.mdui', () => {
    const filePath = fs.existsSync(path.resolve(__dirname, '../../../apps/demo/mdui/Sample.mdui'))
      ? path.resolve(__dirname, '../../../apps/demo/mdui/Sample.mdui')
      : path.resolve(__dirname, '../../../../../samples/mdui/Sample.mdui');
    const content = fs.readFileSync(filePath, 'utf8');

    const view = new MarkdownView();
    document.body.appendChild(view);
    view.content = content;

    // Find all accordions
    const accordions = view.querySelectorAll('.mdui-accordion');
    expect(accordions.length).toBe(3);

    // Verify first accordion: faq-install
    const installAcc = view.querySelector('#faq-install');
    expect(installAcc).not.toBeNull();
    const installTrigger = installAcc?.querySelector('.mdui-accordion-trigger') as HTMLButtonElement;
    expect(installTrigger).not.toBeNull();
    expect(installTrigger.textContent).toContain('How easy is it to install OrbitMesh?');

    const installContent = installAcc?.querySelector('.mdui-accordion-content');
    expect(installContent).not.toBeNull();
    expect(installContent?.textContent).toContain('OrbitMesh requires no complex wiring or technician visit');

    // Initially collapsed
    expect(installAcc?.getAttribute('data-expanded')).toBe('false');

    // Click to expand
    installTrigger.click();
    expect(installAcc?.getAttribute('data-expanded')).toBe('true');
    expect(installTrigger.getAttribute('aria-expanded')).toBe('true');

    // Click to collapse
    installTrigger.click();
    expect(installAcc?.getAttribute('data-expanded')).toBe('false');
    expect(installTrigger.getAttribute('aria-expanded')).toBe('false');

    // Verify second accordion: faq-weather
    const weatherAcc = view.querySelector('#faq-weather');
    expect(weatherAcc).not.toBeNull();
    const weatherTrigger = weatherAcc?.querySelector('.mdui-accordion-trigger');
    expect(weatherTrigger?.textContent).toContain('Does the hardware work in bad weather?');
    const weatherContent = weatherAcc?.querySelector('.mdui-accordion-content');
    expect(weatherContent?.textContent).toContain('The terminal features an integrated heater that automatically detects snowfall');

    // Verify third accordion: faq-contract
    const contractAcc = view.querySelector('#faq-contract');
    expect(contractAcc).not.toBeNull();
    const contractTrigger = contractAcc?.querySelector('.mdui-accordion-trigger');
    expect(contractTrigger?.textContent).toContain('Are there long-term contracts?');
    const contractContent = contractAcc?.querySelector('.mdui-accordion-content');
    expect(contractContent?.textContent).toContain('No long-term contracts or cancellation fees');

    document.body.removeChild(view);
  });

  it('supports pre-expanded open attribute and showmore style', () => {
    const mdui = `
^^^ terms open
style: showmore
---
**Terms and Conditions**
vvv
These are the extended terms and conditions.
^^^
`.trim();

    const view = new MarkdownView();
    document.body.appendChild(view);
    view.content = mdui;

    const accordion = view.querySelector('#terms');
    expect(accordion).not.toBeNull();
    expect(accordion?.getAttribute('data-expanded')).toBe('true');

    const trigger = accordion?.querySelector('.mdui-accordion-trigger') as HTMLButtonElement;
    expect(trigger).not.toBeNull();
    expect(trigger.textContent).toContain('Terms and Conditions');
    expect(trigger.textContent).toContain('Show less');

    // Click to collapse
    trigger.click();
    expect(accordion?.getAttribute('data-expanded')).toBe('false');
    expect(trigger.textContent).toContain('Show more');

    document.body.removeChild(view);
  });

  it('supports sequential accordion items with implicit closing', () => {
    const mdui = `
^^^ item-1
**Question 1**
vvv
Answer 1
^^^ item-2
**Question 2**
vvv
Answer 2
^^^
`.trim();

    const parser = new MarkdownSAXParser();
    const blocks = parser.parseToBlocks(mdui);

    expect(blocks.length).toBe(2);
    expect(blocks[0].id).toBe('item-1');
    expect(blocks[0].defaultChildren?.[0].rawText).toContain('Question 1');
    expect(blocks[0].children?.[0].rawText).toContain('Answer 1');

    expect(blocks[1].id).toBe('item-2');
    expect(blocks[1].defaultChildren?.[0].rawText).toContain('Question 2');
    expect(blocks[1].children?.[0].rawText).toContain('Answer 2');
  });
});
