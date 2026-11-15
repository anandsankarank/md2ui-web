import { describe, it, expect } from 'vitest';
import {
  computeColumnWeights,
  isTableFeasibleHorizontally,
  measureDynamicTypeMetrics,
  MarkdownTableView
} from '../src/components/MarkdownTableView';
import { ParsedBlock } from '@a-mdui/core';

describe('Adaptive Content-Weighted Table & Dynamic Type Feasibility', () => {
  it('correctly calculates mode-weighted column proportions', () => {
    const headers = ['Screen', 'Native Code (iOS + Android + Web)', 'Shared .MDUI'];
    const rows = [
      ['1. Login Screen', '~360 lines (3 codebases)', '25 lines (1 file)'],
      ['2. User Profile', '~280 lines (3 codebases)', '22 lines (1 file)'],
      ['3. Settings Dashboard', '~420 lines (3 codebases)', '30 lines (1 file)'],
      ['4. Checkout', '~340 lines (3 codebases)', '24 lines (1 file)'],
    ];

    const result = computeColumnWeights(headers, rows);
    expect(result.weights).toHaveLength(3);

    // Sum of normalized weights should equal 1.0 (100%)
    const sumWeights = result.weights.reduce((a, b) => a + b, 0);
    expect(sumWeights).toBeCloseTo(1.0, 4);

    // Column 1 (Native Code) has the largest header/content length and should have highest weight
    expect(result.weights[1]).toBeGreaterThan(result.weights[0]);
    expect(result.weights[1]).toBeGreaterThan(result.weights[2]);
  });

  it('evaluates feasibility based on 10-character single-line threshold', () => {
    // 3 columns with weights ~28.6%, ~47.1%, ~24.3%
    const weights = [0.286, 0.471, 0.243];
    const charWidthPx = 8.0;
    const paddingPx = 20.0;

    // Mobile width (380px):
    // Col 2 allocated = 380 * 0.243 = 92.34px
    // Usable = 92.34 - 20 = 72.34px
    // Visible chars = 72.34 / 8.0 = 9.04 chars < 10 -> MUST BE FALSE (reflow to vertical)
    expect(isTableFeasibleHorizontally(380, weights, charWidthPx, paddingPx)).toBe(false);

    // Tablet / Desktop width (768px):
    // Col 2 allocated = 768 * 0.243 = 186.6px
    // Usable = 186.6 - 20 = 166.6px
    // Visible chars = 166.6 / 8.0 = 20.8 chars >= 10 -> MUST BE TRUE (horizontal table)
    expect(isTableFeasibleHorizontally(768, weights, charWidthPx, paddingPx)).toBe(true);
  });

  it('dynamically adapts feasibility when font size / dynamic type scales up', () => {
    const weights = [0.286, 0.471, 0.243];
    const paddingPx = 20.0;
    const containerWidth = 520;

    // Normal font size (char width = 7.5px):
    // Col 2 usable = (520 * 0.243) - 20 = 106.36px
    // Visible chars = 106.36 / 7.5 = 14.18 >= 10 -> Feasible
    expect(isTableFeasibleHorizontally(containerWidth, weights, 7.5, paddingPx)).toBe(true);

    // Accessibility enlarged Dynamic Type (char width = 12.0px):
    // Visible chars = 106.36 / 12.0 = 8.86 < 10 -> Infeasible, must reflow to vertical!
    expect(isTableFeasibleHorizontally(containerWidth, weights, 12.0, paddingPx)).toBe(false);
  });

  it('renders table DOM with colgroup and initial classes', () => {
    const mockBlock: ParsedBlock = {
      kind: 'table',
      children: [
        {
          kind: 'tableRow',
          attributes: { isHeader: true },
          children: [
            { kind: 'tableCell', rawText: 'A' },
            { kind: 'tableCell', rawText: 'B' }
          ]
        },
        {
          kind: 'tableRow',
          children: [
            { kind: 'tableCell', rawText: '1' },
            { kind: 'tableCell', rawText: '2' }
          ]
        }
      ]
    };

    const renderSpans = (b: ParsedBlock) => {
      const frag = document.createDocumentFragment();
      frag.textContent = b.rawText || '';
      return frag;
    };

    const element = MarkdownTableView.render(mockBlock, renderSpans);
    expect(element.classList.contains('mdui-table-wrapper')).toBe(true);
    const table = element.querySelector('table');
    expect(table).not.toBeNull();
    const colgroup = table?.querySelector('colgroup');
    expect(colgroup).not.toBeNull();
    expect(colgroup?.querySelectorAll('col')).toHaveLength(2);
  });
});
