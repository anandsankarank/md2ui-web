import { ParsedBlock } from '@a-mdui/core';

export interface ColumnMetricResult {
  weights: number[];
  columnModes: number[];
}

/**
 * Extracts plain text from a ParsedBlock cell hierarchy
 */
function extractCellRawText(cellBlock: ParsedBlock): string {
  if (cellBlock.rawText) return cellBlock.rawText;
  if (cellBlock.children && cellBlock.children.length > 0) {
    return cellBlock.children.map(extractCellRawText).join(' ');
  }
  return '';
}

/**
 * Strips inline markdown tokens, links, and attribute blocks to get visual length
 */
function stripMarkdownFormatting(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1') // [link](url) -> link
    .replace(/[`*_~]/g, '')                     // bold/italic/code ticks
    .replace(/\{[^}]+\}/g, '')                  // {.success}, etc.
    .trim();
}

/**
 * Calculates statistical 70th-percentile (P70) length for each column and derives proportional weights.
 * Applies a prose wrapping damping curve for columns exceeding 40 characters so multi-line prose
 * wraps naturally without starving adjacent columns.
 */
export function computeColumnWeights(headers: string[], rows: string[][]): ColumnMetricResult {
  const colCount = Math.max(headers.length, ...rows.map((r) => r.length), 1);
  const columnMetrics: number[] = [];
  const MIN_CHAR_FLOOR = 8;
  const PROSE_WRAP_CAP = 40;

  for (let c = 0; c < colCount; c++) {
    const headerLen = stripMarkdownFormatting(headers[c] || '').length;
    const lengths: number[] = [];

    for (let r = 0; r < rows.length; r++) {
      const cellText = stripMarkdownFormatting(rows[r]?.[c] || '');
      if (cellText.length > 0) {
        lengths.push(cellText.length);
      }
    }

    // Calculate 70th Percentile (P70)
    let p70 = headerLen;
    if (lengths.length > 0) {
      lengths.sort((a, b) => a - b);
      const p70Index = Math.min(Math.floor(lengths.length * 0.70), lengths.length - 1);
      p70 = lengths[p70Index];
    }

    let effectiveMetric = Math.max(headerLen, p70, MIN_CHAR_FLOOR);

    // Prose wrapping damping: long sentences wrap across multiple lines in a table,
    // so compress metrics beyond PROSE_WRAP_CAP to avoid starving other columns.
    if (effectiveMetric > PROSE_WRAP_CAP) {
      effectiveMetric = PROSE_WRAP_CAP + Math.sqrt(effectiveMetric - PROSE_WRAP_CAP) * 2;
    }

    columnMetrics.push(effectiveMetric);
  }

  const total = columnMetrics.reduce((acc, m) => acc + m, 0) || 1;
  const weights = columnMetrics.map((m) => m / total);
  return { weights, columnModes: columnMetrics };
}

/**
 * Measures dynamic character width and cell padding in real-time, responding
 * to Dynamic Type, browser zoom, and root font scaling.
 * Supports configurable single-line character thresholds via CSS property `--mdui-table-min-chars`
 * or HTML attribute `table-min-chars` / `data-table-min-chars`.
 */
export function measureDynamicTypeMetrics(sampleCell: HTMLElement): { charWidthPx: number; cellPaddingPx: number; minChars: number } {
  if (typeof window === 'undefined') {
    return { charWidthPx: 8, cellPaddingPx: 16, minChars: 10 };
  }

  const style = window.getComputedStyle(sampleCell);
  const paddingLeft = parseFloat(style.paddingLeft) || 8;
  const paddingRight = parseFloat(style.paddingRight) || 8;
  const cellPaddingPx = paddingLeft + paddingRight;

  // Configurable min single-line chars threshold:
  // 1. CSS Custom property: --mdui-table-min-chars: 8
  // 2. HTML attribute on parent container or a-mdui: table-min-chars="8" or data-table-min-chars="8"
  // 3. Fallback default: 10
  const cssMinChars = parseFloat(style.getPropertyValue('--mdui-table-min-chars'));
  const hostEl = sampleCell.closest('a-mdui') || sampleCell.closest('[table-min-chars]') || sampleCell.closest('[data-table-min-chars]');
  const attrMinChars = hostEl ? parseFloat(hostEl.getAttribute('table-min-chars') || hostEl.getAttribute('data-table-min-chars') || '') : NaN;
  const minChars = !isNaN(cssMinChars) && cssMinChars > 0 ? cssMinChars : (!isNaN(attrMinChars) && attrMinChars > 0 ? attrMinChars : 10);

  let charWidthPx = (parseFloat(style.fontSize) || 13) * 0.6;
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const fontStr = `${style.fontWeight || '400'} ${style.fontSize || '13px'} ${style.fontFamily || 'sans-serif'}`;
      ctx.font = fontStr;
      const measured = ctx.measureText('0').width;
      if (measured > 0) {
        charWidthPx = measured;
      }
    }
  } catch {
    // Canvas fallback
  }

  return { charWidthPx, cellPaddingPx, minChars };
}

/**
 * Feasibility Check:
 * Returns true if and only if EVERY column has enough allocated width to display
 * at least `minSingleLineChars` (configurable, default 10) on a single line without wrapping.
 */
export function isTableFeasibleHorizontally(
  availableWidth: number,
  weights: number[],
  charWidthPx: number,
  cellPaddingPx: number,
  minSingleLineChars: number = 10
): boolean {
  if (availableWidth <= 0 || weights.length === 0) return true;

  for (let j = 0; j < weights.length; j++) {
    const allocatedColWidth = availableWidth * weights[j];
    const usableWidth = allocatedColWidth - cellPaddingPx;
    const visibleChars = usableWidth / charWidthPx;

    // If ANY column has fewer than required single-line characters:
    if (visibleChars < minSingleLineChars) {
      return false; // Not feasible horizontally -> reflow to vertical
    }
  }

  return true;
}

export class MarkdownTableView {
  static render(
    block: ParsedBlock,
    renderSpans: (block: ParsedBlock) => DocumentFragment,
    customClass?: string
  ): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = `mdui-table-wrapper ${customClass || ''}`.trim();
    wrapper.setAttribute('data-layout-follow', 'true');

    const table = document.createElement('table');
    table.className = 'mdui-table';

    const thead = document.createElement('thead');
    thead.className = 'mdui-table-thead';
    const tbody = document.createElement('tbody');
    tbody.className = 'mdui-table-tbody';

    const headers: string[] = [];
    const rowsData: string[][] = [];

    if (block.children) {
      for (const rowBlock of block.children) {
        if (rowBlock.kind === 'tableRow') {
          const isHeader = Boolean(rowBlock.attributes?.isHeader);
          const tr = document.createElement('tr');
          tr.className = isHeader ? 'mdui-table-header-row' : 'mdui-table-row';

          const currentRowData: string[] = [];

          if (rowBlock.children) {
            let colIndex = 0;
            for (const cellBlock of rowBlock.children) {
              const cellTag = isHeader ? 'th' : 'td';
              const cell = document.createElement(cellTag);
              cell.className = isHeader ? 'mdui-table-th' : 'mdui-table-td';

              if (cellBlock.attributes?.align) {
                cell.style.textAlign = cellBlock.attributes.align;
              }

              // Render inner paragraph spans
              const frag = document.createDocumentFragment();
              if (cellBlock.children && cellBlock.children.length > 0) {
                for (const p of cellBlock.children) {
                  frag.appendChild(renderSpans(p));
                }
              } else if (cellBlock.rawText) {
                frag.appendChild(renderSpans(cellBlock));
              }

              const cellText = extractCellRawText(cellBlock) || frag.textContent || '';

              if (isHeader) {
                const headerText = cellText.trim() || `Col ${colIndex + 1}`;
                headers.push(headerText);
                cell.appendChild(frag);
              } else {
                currentRowData.push(cellText.trim());
                const headerLabel = headers[colIndex] || '';
                cell.setAttribute('data-header', headerLabel);

                const cellContent = document.createElement('span');
                cellContent.className = 'mdui-table-cell-content';
                cellContent.appendChild(frag);
                cell.appendChild(cellContent);
              }

              tr.appendChild(cell);
              colIndex++;
            }
          }

          if (isHeader) {
            thead.appendChild(tr);
          } else {
            rowsData.push(currentRowData);
            tbody.appendChild(tr);
          }
        }
      }
    }

    // Compute column statistical Mode lengths and normalized weights
    const { weights } = computeColumnWeights(headers, rowsData);

    // Build colgroup with mode-weighted percentages
    const colgroup = document.createElement('colgroup');
    const colElements: HTMLTableColElement[] = [];
    for (let c = 0; c < weights.length; c++) {
      const col = document.createElement('col');
      col.style.width = `${(weights[c] * 100).toFixed(2)}%`;
      colgroup.appendChild(col);
      colElements.push(col);
    }
    table.appendChild(colgroup);

    if (thead.children.length > 0) {
      table.appendChild(thead);
    }
    table.appendChild(tbody);
    wrapper.appendChild(table);

    // Responsive container-aware observer: dynamically measures Dynamic Type character width
    // and determines horizontal feasibility based on the 10-character single-line threshold.
    // Employs layout state caching, width threshold de-jittering, and hysteresis to prevent
    // layout thrashing and scrolling flicker on mobile browsers.
    let currentLayout: 'horizontal' | 'compact' | null = null;
    let lastWidth = -1;
    let cachedCharWidth = 0;
    let cachedPadding = 0;
    let cachedMinChars = 10;

    const updateLayout = () => {
      const availableWidth = wrapper.clientWidth;
      if (availableWidth <= 0) return;

      // Skip negligible sub-pixel or micro-dimension changes (< 3px) common during mobile scrolling
      if (lastWidth > 0 && Math.abs(availableWidth - lastWidth) < 3) return;
      lastWidth = availableWidth;

      if (cachedCharWidth <= 0) {
        const sampleCell = (wrapper.querySelector('td') as HTMLElement) || (wrapper.querySelector('th') as HTMLElement) || wrapper;
        const metrics = measureDynamicTypeMetrics(sampleCell);
        cachedCharWidth = metrics.charWidthPx;
        cachedPadding = metrics.cellPaddingPx;
        cachedMinChars = metrics.minChars;
      }

      // Hysteresis buffer (8px) prevents layout oscillation/chattering near boundary
      const buffer = currentLayout === 'horizontal' ? 8 : 0;
      const isFeasible = isTableFeasibleHorizontally(availableWidth + buffer, weights, cachedCharWidth, cachedPadding, cachedMinChars);

      const targetLayout = isFeasible ? 'horizontal' : 'compact';
      if (targetLayout === currentLayout) return; // Prevent redundant DOM mutations during scroll

      currentLayout = targetLayout;

      if (isFeasible) {
        wrapper.classList.remove('mdui-table-compact');
        wrapper.classList.add('mdui-table-horizontal');
        table.style.tableLayout = 'fixed';
        colElements.forEach((col, idx) => {
          col.style.width = `${(weights[idx] * 100).toFixed(2)}%`;
        });
      } else {
        wrapper.classList.remove('mdui-table-horizontal');
        wrapper.classList.add('mdui-table-compact');
        table.style.tableLayout = '';
      }
    };

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          const width = entry.contentRect.width;
          if (width > 0 && (lastWidth <= 0 || Math.abs(width - lastWidth) >= 3)) {
            updateLayout();
          }
        }
      });
      ro.observe(wrapper);
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('orientationchange', () => {
        cachedCharWidth = 0; // Invalidate font metrics on rotation
        lastWidth = -1;
        setTimeout(updateLayout, 80);
      }, { passive: true });
    }

    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => updateLayout());
    } else {
      setTimeout(updateLayout, 0);
    }

    return wrapper;
  }
}

