import { ParsedBlock, MarkdownAction } from '@a-mdui/core';

function escapeHtml(str: string): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ChartDataPoint {
  label: string;
  value: number;
  formattedValue: string;
  series?: string;
}

export class MarkdownChartView {
  static canHandle(style: string): boolean {
    const s = style.toLowerCase().replace(/-/g, '');
    return [
      'barchart', 'horizontalbarchart', 'linechart', 'piechart',
      'progresschart', 'chart', 'areachart', 'pointchart', 'scatterchart', 'donutchart'
    ].includes(s);
  }

  private static positionTooltip(tooltip: HTMLElement, leftPct: number, topPct: number): void {
    const clampedLeft = Math.max(5, Math.min(95, leftPct));
    let transformX = '-50%';
    let arrowLeft = '50%';
    if (clampedLeft > 68) {
      transformX = '-85%';
      arrowLeft = '85%';
    } else if (clampedLeft < 32) {
      transformX = '-15%';
      arrowLeft = '15%';
    }
    tooltip.style.left = `${clampedLeft}%`;
    tooltip.style.top = `${topPct}%`;
    tooltip.style.transform = `translate(${transformX}, -100%) translateY(-10px)`;
    tooltip.style.setProperty('--arrow-left', arrowLeft);
    tooltip.classList.add('visible');
  }

  static render(
    block: ParsedBlock,
    options: {
      state: Record<string, unknown>;
      onStateChange: (key: string, value: unknown) => void;
      onAction: (action: MarkdownAction) => void;
      renderChildren: () => HTMLElement[];
    }
  ): HTMLElement {
    const group = block.group;
    const style = (group?.style || 'chart').toLowerCase();
    const container = document.createElement('div');
    container.className = `mdui-card mdui-chart-card mdui-${style}`;

    // Extract attributes
    const selectionKey = (group?.attributes?.selection || block.attributes?.selection || '').replace(/^@/, '');
    const triggerRaw = group?.attributes?.trigger || block.attributes?.trigger || group?.attributes?.onSelect || block.attributes?.onSelect;
    const currentSelected = selectionKey ? String(options.state[selectionKey] || '') : '';

    const seriesKey = group?.attributes?.series || block.attributes?.series;
    const isSameColor = Boolean(
      (group?.attributes && 'same-color' in group.attributes) ||
      (block.attributes && 'same-color' in block.attributes) ||
      group?.compoundStyles?.includes('same-color') ||
      group?.style?.includes('same-color')
    );

    // Extract data from child table if present
    const tableBlock = (block.children || []).find(c => c.kind === 'table');
    const titleBlock = (block.children || []).find(c => c.kind === 'heading');
    const descBlock = (block.children || []).find(c => c.kind === 'paragraph');

    // Render title and subtitle
    if (titleBlock) {
      const h = document.createElement(`h${titleBlock.level || 4}`);
      h.className = `mdui-heading mdui-h${titleBlock.level || 4}`;
      h.textContent = titleBlock.rawText || '';
      container.appendChild(h);
    }

    if (descBlock) {
      const p = document.createElement('p');
      p.className = 'mdui-chart-desc mdui-paragraph';
      p.textContent = descBlock.rawText || '';
      container.appendChild(p);
    }

    if (tableBlock && tableBlock.children && tableBlock.children.length > 0) {
      const rowBlocks = tableBlock.children.filter(c => c.kind === 'tableRow');
      const headerRow = rowBlocks.find(r => r.attributes?.isHeader) || rowBlocks[0];
      const dataRows = rowBlocks.filter(r => r !== headerRow);

      const getCellText = (cell: ParsedBlock): string => {
        if (cell.rawText && cell.rawText.trim()) return cell.rawText.trim();
        if (cell.children && cell.children.length > 0) {
          return (cell.children[0].rawText || '').trim();
        }
        return '';
      };

      const headers = headerRow && headerRow.children ? headerRow.children.map(getCellText) : [];
      const rows = dataRows.map(r => ({
        cells: (r.children || []).map(getCellText)
      }));

      const uniqueRowLabels = new Set(rows.map(r => (r.cells[0] || '').trim())).size;
      const isLongFormatThreeCol =
        rows.length > 0 &&
        rows[0].cells.length === 3 &&
        (Boolean(seriesKey) ||
          /^series$/i.test((headers[1] || '').trim()) ||
          isNaN(parseFloat((rows[0].cells[1] || '').replace(/[^0-9.-]/g, ''))) ||
          uniqueRowLabels < rows.length);

      const isWideMultiSeries =
        rows.length > 0 &&
        rows[0].cells.length >= 3 &&
        !isLongFormatThreeCol;

      const hasExplicitSeries = Boolean(seriesKey) || isLongFormatThreeCol || isWideMultiSeries;
      const data: ChartDataPoint[] = [];

      for (const row of rows) {
        if (isWideMultiSeries && row.cells.length >= 3) {
          const label = row.cells[0].trim();
          for (let colIdx = 1; colIdx < row.cells.length; colIdx++) {
            const seriesName = (headers[colIdx] || `Series ${colIdx}`).trim();
            const rawVal = row.cells[colIdx].trim();
            const num = parseFloat(rawVal.replace(/[^0-9.-]/g, '')) || 0;
            data.push({
              label,
              series: seriesName,
              value: num,
              formattedValue: rawVal
            });
          }
        } else if (hasExplicitSeries && row.cells.length >= 3) {
          const label = row.cells[0].trim();
          const series = row.cells[1].trim();
          const rawVal = row.cells[2].trim();
          const num = parseFloat(rawVal.replace(/[^0-9.-]/g, '')) || 0;
          data.push({
            label,
            series,
            value: num,
            formattedValue: rawVal
          });
        } else if (row.cells.length >= 2) {
          const label = row.cells[0].trim();
          const rawVal = row.cells[1].trim();
          const num = parseFloat(rawVal.replace(/[^0-9.-]/g, '')) || 0;
          data.push({
            label,
            value: num,
            formattedValue: rawVal
          });
        }
      }

      const chartWrapper = document.createElement('div');
      chartWrapper.className = 'mdui-chart-graphic-wrapper';

      const handleItemSelect = (targetOrToggleLabel: string) => {
        let nextVal: string;
        if (targetOrToggleLabel === '') {
          nextVal = '';
        } else if (currentSelected === targetOrToggleLabel) {
          nextVal = '';
        } else {
          nextVal = targetOrToggleLabel;
        }

        const matchedPoint = data.find(d => d.label === nextVal);
        const total = data.reduce((acc, d) => acc + d.value, 0) || 1;
        const val = matchedPoint ? matchedPoint.value : 0;
        const fraction = total > 0 ? val / total : 0;
        const percent = Math.round(fraction * 100);

        if (selectionKey) {
          if (nextVal) {
            options.onStateChange('selectedKey', nextVal);
            options.onStateChange('selectedItem', nextVal);
            options.onStateChange('selectedValue', val);
            options.onStateChange('selectedTotal', total);
            options.onStateChange('selectedFraction', fraction);
            options.onStateChange('selectedPercent', percent);
            options.onStateChange(selectionKey, nextVal);
          } else {
            options.onStateChange('selectedKey', '');
            options.onStateChange('selectedItem', '');
            options.onStateChange('selectedValue', '');
            options.onStateChange('selectedTotal', '');
            options.onStateChange('selectedFraction', '');
            options.onStateChange('selectedPercent', '');
            options.onStateChange(selectionKey, '');
          }
        }

        if (triggerRaw) {
          options.onAction({
            id: `chart_sel_${targetOrToggleLabel}`,
            label: nextVal,
            trigger: { type: 'event', payload: `${triggerRaw}:${nextVal}` },
            style: 'secondary',
            attributes: {}
          });
        }
      };

      const normalizedStyle = style.replace(/-/g, '');
      if (normalizedStyle === 'barchart' || normalizedStyle === 'chart') {
        if (hasExplicitSeries && data.some(d => d.series)) {
          chartWrapper.appendChild(this.renderMultiBarChart(data, currentSelected, isSameColor, handleItemSelect));
        } else {
          chartWrapper.appendChild(this.renderBarChart(data, currentSelected, handleItemSelect));
        }
      } else if (normalizedStyle === 'horizontalbarchart') {
        chartWrapper.appendChild(this.renderHorizontalBarChart(data, currentSelected, handleItemSelect));
      } else if (normalizedStyle === 'linechart') {
        if (headers.length >= 3) {
          chartWrapper.appendChild(this.renderMultiLineChart(headers, rows, currentSelected, handleItemSelect));
        } else {
          chartWrapper.appendChild(this.renderLineChart(data, currentSelected, handleItemSelect));
        }
      } else if (normalizedStyle === 'areachart') {
        chartWrapper.appendChild(this.renderAreaChart(data, currentSelected, handleItemSelect));
      } else if (normalizedStyle === 'pointchart' || normalizedStyle === 'scatterchart') {
        chartWrapper.appendChild(this.renderPointChart(data, currentSelected, handleItemSelect));
      } else if (normalizedStyle === 'piechart' || normalizedStyle === 'donutchart') {
        chartWrapper.appendChild(this.renderPieChart(data, currentSelected, handleItemSelect, normalizedStyle === 'donutchart'));
      } else if (normalizedStyle === 'progresschart') {
        chartWrapper.appendChild(this.renderProgressChart(data, currentSelected, handleItemSelect));
      }

      container.appendChild(chartWrapper);
    } else {
      // Fallback: render default children
      for (const child of options.renderChildren()) {
        container.appendChild(child);
      }
    }

    return container;
  }

  private static wrapChartLabel(label: string, maxLineLen = 8): string[] {
    if (!label) return [''];
    const words = label.trim().split(/\s+/);
    if (words.length === 1) {
      return [words[0].length > 11 ? words[0].slice(0, 10) + '…' : words[0]];
    }

    const lines: string[] = [];
    let currentLine = '';
    for (const word of words) {
      if (!currentLine) {
        currentLine = word;
      } else if ((currentLine + ' ' + word).length <= maxLineLen) {
        currentLine += ' ' + word;
      } else {
        lines.push(currentLine);
        currentLine = word;
      }
    }
    if (currentLine) {
      lines.push(currentLine);
    }
    return lines.slice(0, 2);
  }

  private static renderBarChart(
    data: ChartDataPoint[],
    selected: string,
    onSelect: (label: string) => void
  ): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'mdui-chart-barchart-container';
    wrap.style.position = 'relative';

    const maxVal = Math.max(...data.map(d => d.value), 1);
    const total = data.reduce((acc, d) => acc + d.value, 0) || 1;
    const hasSelection = Boolean(selected);

    const svgWidth = Math.max(380, data.length * 80 + 40);
    const svgHeight = 230;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${svgWidth} ${svgHeight}`);
    svg.setAttribute('class', `mdui-chart-svg ${hasSelection ? 'mdui-chart-has-selection' : ''}`);

    // Defs gradient
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    defs.innerHTML = `
      <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3b82f6" />
        <stop offset="100%" stop-color="#1d4ed8" />
      </linearGradient>
      <linearGradient id="barGradActive" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#10b981" />
        <stop offset="100%" stop-color="#059669" />
      </linearGradient>
    `;
    svg.appendChild(defs);

    // Floating Tooltip Callout (hidden by default, shown ONLY on interaction)
    const tooltip = document.createElement('div');
    tooltip.className = 'mdui-chart-tooltip';
    tooltip.style.pointerEvents = 'none';
    wrap.appendChild(tooltip);

    const updateTooltip = (point: ChartDataPoint, barX: number, barY: number) => {
      const pct = ((point.value / total) * 100).toFixed(1);
      const isPlainRawNumber = Boolean(point.formattedValue && /^-?\d+(?:\.\d+)?$/.test(point.formattedValue.trim()));
      const displayVal = (!point.formattedValue || isPlainRawNumber) && Number.isFinite(point.value)
        ? point.value.toLocaleString()
        : (point.formattedValue || String(point.value));
      const valStr = escapeHtml(displayVal);
      const safeLabel = escapeHtml(point.label);
      tooltip.innerHTML = `
        <div class="mdui-chart-tooltip-header">${safeLabel}</div>
        <div class="mdui-chart-tooltip-body">
          <span class="mdui-chart-tooltip-val">${valStr}</span>
          <span class="mdui-chart-tooltip-badge">${pct}%</span>
        </div>
      `;
      const leftPct = ((barX + 20) / svgWidth) * 100;
      const topPct = (barY / svgHeight) * 100;
      MarkdownChartView.positionTooltip(tooltip, leftPct, topPct);
    };

    const hideTooltip = () => {
      tooltip.classList.remove('visible');
    };

    const barGroups: SVGElement[] = [];

    data.forEach((d, i) => {
      const x = 30 + i * 80;
      const barHeight = Math.max(14, (d.value / maxVal) * 125);
      const y = 168 - barHeight;
      const isSelected = selected === d.label;

      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.style.cursor = 'pointer';
      g.setAttribute('class', `mdui-bar-group ${isSelected ? 'active' : ''}`);
      barGroups.push(g);

      // Background hit area
      const hitRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      hitRect.setAttribute('x', String(x - 10));
      hitRect.setAttribute('y', '10');
      hitRect.setAttribute('width', '60');
      hitRect.setAttribute('height', '200');
      hitRect.setAttribute('fill', 'rgba(0, 0, 0, 0.001)');
      hitRect.setAttribute('pointer-events', 'all');
      hitRect.style.pointerEvents = 'all';
      g.appendChild(hitRect);

      // Bar rect
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', String(x));
      rect.setAttribute('y', String(y));
      rect.setAttribute('width', '40');
      rect.setAttribute('height', String(barHeight));
      rect.setAttribute('rx', '6');
      rect.setAttribute('fill', isSelected ? 'url(#barGradActive)' : 'url(#barGrad)');
      rect.setAttribute('class', 'mdui-chart-bar');
      rect.style.pointerEvents = 'none';
      g.appendChild(rect);

      // Value text above bar
      const valText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      valText.setAttribute('x', String(x + 20));
      valText.setAttribute('y', String(y - 7));
      valText.setAttribute('text-anchor', 'middle');
      valText.setAttribute('fill', isSelected ? '#10b981' : '#94a3b8');
      valText.setAttribute('font-size', '11');
      valText.setAttribute('font-weight', '600');
      valText.setAttribute('class', 'mdui-chart-val');
      valText.style.pointerEvents = 'none';
      valText.textContent = d.formattedValue;
      g.appendChild(valText);

      // Category label below bar (with multi-line word wrapping)
      const lines = this.wrapChartLabel(d.label, 9);
      const startY = lines.length === 1 ? 193 : 187;

      const lblText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      lblText.setAttribute('x', String(x + 20));
      lblText.setAttribute('y', String(startY));
      lblText.setAttribute('text-anchor', 'middle');
      lblText.setAttribute('class', `mdui-chart-label ${isSelected ? 'active' : ''}`);
      lblText.setAttribute('font-size', '11');
      lblText.setAttribute('font-weight', isSelected ? '700' : '500');
      lblText.style.pointerEvents = 'none';

      lines.forEach((lineStr, lineIdx) => {
        const tspan = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
        tspan.setAttribute('x', String(x + 20));
        tspan.setAttribute('dy', lineIdx === 0 ? '0' : '13');
        tspan.textContent = lineStr;
        lblText.appendChild(tspan);
      });
      g.appendChild(lblText);

      // Tooltips ONLY show on interaction (hover/touch)
      g.addEventListener('mouseenter', () => {
        updateTooltip(d, x, y);
      });

      g.addEventListener('mouseleave', () => {
        hideTooltip();
      });

      g.addEventListener('click', () => {
        const isCurrentlyActive = g.classList.contains('active');
        if (isCurrentlyActive) {
          // Deselect
          g.classList.remove('active');
          svg.classList.remove('mdui-chart-has-selection');
          hideTooltip();
          onSelect(d.label);
        } else {
          barGroups.forEach(grp => grp.classList.remove('active'));
          g.classList.add('active');
          svg.classList.add('mdui-chart-has-selection');
          updateTooltip(d, x, y);
          onSelect(d.label);
        }
      });

      svg.appendChild(g);
    });

    svg.addEventListener('mouseleave', hideTooltip);
    wrap.addEventListener('mouseleave', hideTooltip);

    wrap.appendChild(svg);
    return wrap;
  }

  private static renderHorizontalBarChart(
    data: ChartDataPoint[],
    selected: string,
    onSelect: (label: string) => void
  ): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'mdui-chart-hbar-list';

    const maxVal = Math.max(...data.map(d => d.value), 1);

    for (const d of data) {
      const isSelected = selected === d.label;
      const row = document.createElement('div');
      row.className = `mdui-hbar-row ${isSelected ? 'active' : ''}`;
      row.style.cursor = 'pointer';

      const labelSpan = document.createElement('span');
      labelSpan.className = 'mdui-hbar-label';
      labelSpan.textContent = d.label;

      const track = document.createElement('div');
      track.className = 'mdui-hbar-track';

      const fill = document.createElement('div');
      fill.className = 'mdui-hbar-fill';
      const pct = Math.min(100, Math.round((d.value / maxVal) * 100));
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      const valSpan = document.createElement('span');
      valSpan.className = 'mdui-hbar-value';
      valSpan.textContent = d.formattedValue;

      row.appendChild(labelSpan);
      row.appendChild(track);
      row.appendChild(valSpan);

      row.addEventListener('click', () => {
        const wasActive = row.classList.contains('active');
        wrap.querySelectorAll('.mdui-hbar-row').forEach(r => r.classList.remove('active'));
        if (!wasActive) {
          row.classList.add('active');
        }
        if (onSelect) {
          onSelect(wasActive ? '' : d.label);
        }
      });
      wrap.appendChild(row);
    }

    return wrap;
  }

  private static renderLineChart(
    data: ChartDataPoint[],
    selected: string = '',
    onSelect?: (label: string) => void
  ): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'mdui-chart-line-container';
    wrap.style.position = 'relative';

    const maxVal = Math.max(...data.map(d => d.value), 1);
    const minVal = Math.min(...data.map(d => d.value), 0);
    const range = maxVal - minVal || 1;

    const width = 450;
    const height = 180;
    const padding = 35;

    const points = data.map((d, i) => {
      const x = padding + (i / Math.max(1, data.length - 1)) * (width - padding * 2);
      const y = height - padding - ((d.value - minVal) / range) * (height - padding * 2);
      return { x, y, ...d };
    });

    const dPath = points.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
    const areaPath = points.length > 0
      ? `${dPath} L ${points[points.length - 1].x} ${height - padding} L ${points[0].x} ${height - padding} Z`
      : '';

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('class', 'mdui-chart-svg');

    svg.innerHTML = `
      <defs>
        <linearGradient id="lineGradArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="#3b82f6" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      ${areaPath ? `<path d="${areaPath}" fill="url(#lineGradArea)" />` : ''}
      <path d="${dPath}" fill="none" stroke="#3b82f6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    `;

    // Crosshair vertical guide line
    const crosshair = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    crosshair.setAttribute('y1', String(padding - 10));
    crosshair.setAttribute('y2', String(height - padding));
    crosshair.setAttribute('class', 'mdui-chart-crosshair');
    crosshair.style.opacity = '0';
    svg.appendChild(crosshair);

    // Floating Tooltip (shown ONLY on interaction)
    const tooltip = document.createElement('div');
    tooltip.className = 'mdui-chart-tooltip mdui-chart-line-tooltip';
    tooltip.style.pointerEvents = 'none';
    wrap.appendChild(tooltip);

    const circles: SVGCircleElement[] = [];
    const colWidth = points.length > 1 ? (width - padding * 2) / (points.length - 1) : 40;

    points.forEach((p) => {
      const isSelected = selected === p.label;

      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', String(p.x));
      circle.setAttribute('cy', String(p.y));
      circle.setAttribute('r', isSelected ? '6' : '4.5');
      circle.setAttribute('fill', isSelected ? '#10b981' : '#60a5fa');
      circle.setAttribute('stroke', '#0f172a');
      circle.setAttribute('stroke-width', '2');
      circle.setAttribute('class', `mdui-chart-line-point ${isSelected ? 'active' : ''}`);
      svg.appendChild(circle);
      circles.push(circle);

      const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      lbl.setAttribute('x', String(p.x));
      lbl.setAttribute('y', String(height - 12));
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('class', `mdui-chart-label ${isSelected ? 'active' : ''}`);
      lbl.setAttribute('font-size', '10');
      lbl.textContent = p.label;
      svg.appendChild(lbl);

      // Hit area for interaction
      const hitRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      hitRect.setAttribute('x', String(p.x - colWidth / 2));
      hitRect.setAttribute('y', '0');
      hitRect.setAttribute('width', String(colWidth));
      hitRect.setAttribute('height', String(height));
      hitRect.setAttribute('fill', 'transparent');
      hitRect.style.cursor = 'pointer';

      hitRect.addEventListener('mouseenter', () => {
        crosshair.setAttribute('x1', String(p.x));
        crosshair.setAttribute('x2', String(p.x));
        crosshair.style.opacity = '1';

        circle.setAttribute('r', '7');
        circle.classList.add('hovered');

        const safeLabel = escapeHtml(p.label);
        const safeVal = escapeHtml(p.formattedValue || (Number.isFinite(p.value) ? p.value.toLocaleString() : String(p.value)));
        tooltip.innerHTML = `
          <div class="mdui-chart-tooltip-header">${safeLabel}</div>
          <div class="mdui-chart-tooltip-body">
            <span class="mdui-chart-tooltip-val">${safeVal}</span>
          </div>
        `;
        const leftPct = (p.x / width) * 100;
        const topPct = (p.y / height) * 100;
        MarkdownChartView.positionTooltip(tooltip, leftPct, topPct);
      });

      hitRect.addEventListener('mouseleave', () => {
        crosshair.style.opacity = '0';
        circle.setAttribute('r', selected === p.label ? '6' : '4.5');
        circle.classList.remove('hovered');
        tooltip.classList.remove('visible');
      });

      hitRect.addEventListener('click', () => {
        if (onSelect) {
          onSelect(p.label);
        }
      });

      svg.appendChild(hitRect);
    });

    const hideTracking = () => {
      crosshair.style.opacity = '0';
      tooltip.classList.remove('visible');
      circles.forEach((c, i) => {
        c.setAttribute('r', selected === points[i].label ? '6' : '4.5');
        c.classList.remove('hovered');
      });
    };

    svg.addEventListener('mouseleave', hideTracking);
    wrap.addEventListener('mouseleave', hideTracking);

    wrap.appendChild(svg);
    return wrap;
  }

  private static renderMultiLineChart(
    headers: string[],
    rows: { cells: string[] }[],
    selected: string = '',
    onSelect?: (label: string) => void
  ): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'mdui-chart-multiline-container';
    wrap.style.position = 'relative';

    const width = 460;
    const height = 190;
    const padding = 35;

    // Series 1 is headers[1], Series 2 is headers[2]
    const s1Name = headers[1] || 'Series 1';
    const s2Name = headers[2] || 'Series 2';

    const s1Vals = rows.map(r => parseFloat(r.cells[1]?.replace(/[^0-9.-]/g, '') || '0'));
    const s2Vals = rows.map(r => parseFloat(r.cells[2]?.replace(/[^0-9.-]/g, '') || '0'));
    const allVals = [...s1Vals, ...s2Vals];
    const maxVal = Math.max(...allVals, 1);
    const minVal = Math.min(...allVals, 0);
    const range = maxVal - minVal || 1;

    const s1Points = s1Vals.map((v, i) => ({
      x: padding + (i / Math.max(1, rows.length - 1)) * (width - padding * 2),
      y: height - padding - ((v - minVal) / range) * (height - padding * 2),
      label: rows[i].cells[0] || ''
    }));

    const s2Points = s2Vals.map((v, i) => ({
      x: padding + (i / Math.max(1, rows.length - 1)) * (width - padding * 2),
      y: height - padding - ((v - minVal) / range) * (height - padding * 2),
      label: rows[i].cells[0] || ''
    }));

    const d1 = s1Points.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
    const d2 = s2Points.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('class', 'mdui-chart-svg');

    svg.innerHTML = `
      <path d="${d1}" fill="none" stroke="#64748b" stroke-width="2.5" stroke-dasharray="4 4" stroke-linecap="round" />
      <path d="${d2}" fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round" />
    `;

    // Crosshair line
    const crosshair = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    crosshair.setAttribute('y1', String(padding - 10));
    crosshair.setAttribute('y2', String(height - padding));
    crosshair.setAttribute('class', 'mdui-chart-crosshair');
    crosshair.style.opacity = '0';
    svg.appendChild(crosshair);

    // Floating Tooltip (shown ONLY on interaction)
    const tooltip = document.createElement('div');
    tooltip.className = 'mdui-chart-tooltip mdui-chart-line-tooltip';
    tooltip.style.pointerEvents = 'none';
    wrap.appendChild(tooltip);

    const s1Circles: SVGCircleElement[] = [];
    const s2Circles: SVGCircleElement[] = [];

    const colWidth = rows.length > 1 ? (width - padding * 2) / (rows.length - 1) : 40;

    rows.forEach((r, i) => {
      const monthLabel = r.cells[0] || '';
      const isSelected = selected === monthLabel;
      const x = s1Points[i].x;

      // Circle for Series 1
      const c1 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c1.setAttribute('cx', String(s1Points[i].x));
      c1.setAttribute('cy', String(s1Points[i].y));
      c1.setAttribute('r', isSelected ? '5.5' : '4');
      c1.setAttribute('fill', '#94a3b8');
      c1.setAttribute('stroke', '#0f172a');
      c1.setAttribute('stroke-width', '2');
      c1.setAttribute('class', `mdui-chart-line-point s1-point ${isSelected ? 'active' : ''}`);
      svg.appendChild(c1);
      s1Circles.push(c1);

      // Circle for Series 2
      const c2 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c2.setAttribute('cx', String(s2Points[i].x));
      c2.setAttribute('cy', String(s2Points[i].y));
      c2.setAttribute('r', isSelected ? '6' : '4.5');
      c2.setAttribute('fill', '#10b981');
      c2.setAttribute('stroke', '#0f172a');
      c2.setAttribute('stroke-width', '2');
      c2.setAttribute('class', `mdui-chart-line-point s2-point ${isSelected ? 'active' : ''}`);
      svg.appendChild(c2);
      s2Circles.push(c2);

      // X-axis label
      const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      lbl.setAttribute('x', String(x));
      lbl.setAttribute('y', String(height - 12));
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('class', `mdui-chart-label ${isSelected ? 'active' : ''}`);
      lbl.setAttribute('font-size', '10');
      lbl.textContent = monthLabel;
      svg.appendChild(lbl);

      // Hit area column for hover/interaction
      const hitRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      hitRect.setAttribute('x', String(x - colWidth / 2));
      hitRect.setAttribute('y', '0');
      hitRect.setAttribute('width', String(colWidth));
      hitRect.setAttribute('height', String(height));
      hitRect.setAttribute('fill', 'transparent');
      hitRect.style.cursor = 'pointer';

      hitRect.addEventListener('mouseenter', () => {
        crosshair.setAttribute('x1', String(x));
        crosshair.setAttribute('x2', String(x));
        crosshair.style.opacity = '1';

        c1.setAttribute('r', '6');
        c1.classList.add('hovered');
        c2.setAttribute('r', '7');
        c2.classList.add('hovered');

        const v1Str = r.cells[1] || '';
        const v2Str = r.cells[2] || '';
        const v1 = s1Vals[i];
        const v2 = s2Vals[i];

        let growthBadge = '';
        if (v1 > 0 && v2 > 0) {
          const diff = v2 - v1;
          const diffPct = ((diff / v1) * 100).toFixed(1);
          growthBadge = `<span class="mdui-chart-tooltip-badge">${Number(diffPct) >= 0 ? '+' : ''}${diffPct}%</span>`;
        }

        const safeLabel = escapeHtml(monthLabel);
        const safeS1 = escapeHtml(s1Name);
        const safeS2 = escapeHtml(s2Name);
        const safeV1 = escapeHtml(v1Str);
        const safeV2 = escapeHtml(v2Str);

        tooltip.innerHTML = `
          <div class="mdui-chart-tooltip-header">${safeLabel}</div>
          <div class="mdui-chart-tooltip-multiline">
            <div class="mdui-chart-tooltip-row">
              <span class="legend-dot dashed"></span>
              <span class="series-name">${safeS1}:</span>
              <span class="series-val">${safeV1}</span>
            </div>
            <div class="mdui-chart-tooltip-row">
              <span class="legend-dot emerald"></span>
              <span class="series-name">${safeS2}:</span>
              <span class="series-val highlight">${safeV2}</span>
              ${growthBadge}
            </div>
          </div>
        `;

        const leftPct = (x / width) * 100;
        const topY = Math.min(s1Points[i].y, s2Points[i].y);
        const topPct = (topY / height) * 100;
        MarkdownChartView.positionTooltip(tooltip, leftPct, topPct);
      });

      hitRect.addEventListener('mouseleave', () => {
        crosshair.style.opacity = '0';
        c1.setAttribute('r', selected === monthLabel ? '5.5' : '4');
        c1.classList.remove('hovered');
        c2.setAttribute('r', selected === monthLabel ? '6' : '4.5');
        c2.classList.remove('hovered');
        tooltip.classList.remove('visible');
      });

      hitRect.addEventListener('click', () => {
        if (onSelect) {
          onSelect(monthLabel);
        }
      });

      svg.appendChild(hitRect);
    });

    const hideTracking = () => {
      crosshair.style.opacity = '0';
      tooltip.classList.remove('visible');
      rows.forEach((r, i) => {
        const isSel = selected === r.cells[0];
        s1Circles[i].setAttribute('r', isSel ? '5.5' : '4');
        s1Circles[i].classList.remove('hovered');
        s2Circles[i].setAttribute('r', isSel ? '6' : '4.5');
        s2Circles[i].classList.remove('hovered');
      });
    };

    svg.addEventListener('mouseleave', hideTracking);
    wrap.addEventListener('mouseleave', hideTracking);

    // Legend
    const legend = document.createElement('div');
    legend.className = 'mdui-chart-legend';
    legend.innerHTML = `
      <span class="legend-item"><span class="legend-dot dashed"></span> ${escapeHtml(s1Name)}</span>
      <span class="legend-item"><span class="legend-dot emerald"></span> ${escapeHtml(s2Name)}</span>
    `;

    wrap.appendChild(legend);
    wrap.appendChild(svg);
    return wrap;
  }

  private static renderPieChart(
    data: ChartDataPoint[],
    selected: string,
    onSelect: (label: string) => void,
    isDonut: boolean = false
  ): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = `mdui-chart-pie-container ${isDonut ? 'mdui-chart-donut' : 'mdui-chart-pie'}`;

    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];
    const total = data.reduce((acc, d) => acc + d.value, 0) || 1;

    let cumulativePercent = 0;
    const slices = data.map((d, i) => {
      const pct = d.value / total;
      const startAngle = cumulativePercent * 2 * Math.PI;
      cumulativePercent += pct;
      const endAngle = cumulativePercent * 2 * Math.PI;
      return {
        ...d,
        color: colors[i % colors.length],
        startAngle,
        endAngle
      };
    });

    const size = 180;
    const center = size / 2;
    const radius = 70;
    const innerRadius = isDonut ? 45 : 0;

    const hasSelection = Boolean(selected);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.setAttribute('class', `mdui-chart-donut-svg ${isDonut ? '' : 'mdui-chart-pie-svg'} ${hasSelection ? 'mdui-chart-has-selection' : ''}`.trim());

    const slicePaths: SVGElement[] = [];

    slices.forEach(s => {
      const x1 = center + radius * Math.cos(s.startAngle);
      const y1 = center + radius * Math.sin(s.startAngle);
      const x2 = center + radius * Math.cos(s.endAngle);
      const y2 = center + radius * Math.sin(s.endAngle);

      const largeArc = s.endAngle - s.startAngle > Math.PI ? 1 : 0;
      let pathD: string;
      if (isDonut && innerRadius > 0) {
        const ix1 = center + innerRadius * Math.cos(s.endAngle);
        const iy1 = center + innerRadius * Math.sin(s.endAngle);
        const ix2 = center + innerRadius * Math.cos(s.startAngle);
        const iy2 = center + innerRadius * Math.sin(s.startAngle);
        pathD = `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${ix2} ${iy2} Z`;
      } else {
        pathD = `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
      }

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', pathD);
      path.setAttribute('fill', s.color);
      path.setAttribute('class', `mdui-donut-slice ${isDonut ? '' : 'mdui-pie-slice'} ${selected === s.label ? 'active' : ''}`.trim());
      path.style.cursor = 'pointer';
      path.style.transition = 'transform 0.2s, opacity 0.2s';
      slicePaths.push(path);

      svg.appendChild(path);
    });

    // Center Donut Readout (only rendered inside hollow center for donutchart)
    const centerGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    centerGroup.setAttribute('class', 'mdui-donut-center');

    const centerLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    centerLabel.setAttribute('x', String(center));
    centerLabel.setAttribute('y', String(center - 4));
    centerLabel.setAttribute('text-anchor', 'middle');
    centerLabel.setAttribute('class', 'mdui-donut-center-label');

    const centerVal = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    centerVal.setAttribute('x', String(center));
    centerVal.setAttribute('y', String(center + 14));
    centerVal.setAttribute('text-anchor', 'middle');
    centerVal.setAttribute('class', 'mdui-donut-center-val');

    if (isDonut) {
      centerGroup.appendChild(centerLabel);
      centerGroup.appendChild(centerVal);
      svg.appendChild(centerGroup);
    }

    const updateCenter = (label: string, val: string) => {
      centerLabel.textContent = label;
      centerVal.textContent = val;
    };

    let activeSlice = slices.find(s => s.label === selected) || null;
    if (activeSlice) {
      const pct = Math.round((activeSlice.value / total) * 100);
      updateCenter(activeSlice.label, `${pct}%`);
    } else {
      updateCenter('Total', total.toLocaleString());
    }

    slices.forEach((s, idx) => {
      const p = slicePaths[idx];
      const pct = Math.round((s.value / total) * 100);
      p.addEventListener('mouseenter', () => updateCenter(s.label, `${pct}%`));
      p.addEventListener('mouseleave', () => {
        if (activeSlice) {
          const aPct = Math.round((activeSlice.value / total) * 100);
          updateCenter(activeSlice.label, `${aPct}%`);
        } else {
          updateCenter('Total', total.toLocaleString());
        }
      });
      p.addEventListener('click', () => {
        if (selected === s.label) {
          // Deselect
          activeSlice = null;
          slicePaths.forEach(sp => sp.classList.remove('active'));
          svg.classList.remove('mdui-chart-has-selection');
          updateCenter('Total', total.toLocaleString());
          onSelect('');
        } else {
          activeSlice = s;
          slicePaths.forEach(sp => sp.classList.remove('active'));
          p.classList.add('active');
          svg.classList.add('mdui-chart-has-selection');
          updateCenter(s.label, `${pct}%`);
          onSelect(s.label);
        }
      });
    });

    const legend = document.createElement('div');
    legend.className = 'mdui-pie-legend';

    data.forEach((d, i) => {
      const isSelected = selected === d.label;
      const item = document.createElement('div');
      item.className = `mdui-pie-legend-item ${isSelected ? 'active' : ''}`;
      item.style.cursor = 'pointer';

      const colorBox = document.createElement('span');
      colorBox.className = 'legend-color-box';
      colorBox.style.background = colors[i % colors.length];

      const nameSpan = document.createElement('span');
      nameSpan.className = 'legend-name';
      nameSpan.textContent = d.label;

      const valSpan = document.createElement('span');
      valSpan.className = 'legend-val';
      valSpan.textContent = d.formattedValue;

      item.appendChild(colorBox);
      item.appendChild(nameSpan);
      item.appendChild(valSpan);
      item.addEventListener('click', () => {
        if (selected === d.label) {
          onSelect('');
        } else {
          onSelect(d.label);
        }
      });
      legend.appendChild(item);
    });

    wrap.appendChild(svg);
    wrap.appendChild(legend);
    return wrap;
  }

  private static renderProgressChart(
    data: ChartDataPoint[],
    selected: string,
    onSelect: (label: string) => void
  ): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'mdui-chart-progress-list';

    for (const d of data) {
      const isSelected = selected === d.label;
      const card = document.createElement('div');
      card.className = `mdui-progress-card ${isSelected ? 'active' : ''}`;
      card.style.cursor = 'pointer';

      const header = document.createElement('div');
      header.className = 'mdui-progress-header';

      const title = document.createElement('span');
      title.className = 'mdui-progress-title';
      title.textContent = d.label;

      const badge = document.createElement('span');
      badge.className = 'mdui-progress-badge';
      badge.textContent = d.formattedValue;

      header.appendChild(title);
      header.appendChild(badge);

      const track = document.createElement('div');
      track.className = 'mdui-progress-track';

      const bar = document.createElement('div');
      bar.className = 'mdui-progress-bar';
      const pct = Math.min(100, Math.max(0, d.value));
      bar.style.width = `${pct}%`;
      if (pct >= 90) bar.style.backgroundColor = '#10b981';
      else if (pct >= 60) bar.style.backgroundColor = '#3b82f6';
      else bar.style.backgroundColor = '#f59e0b';

      track.appendChild(bar);

      card.appendChild(header);
      card.appendChild(track);

      card.addEventListener('click', () => {
        if (selected === d.label) {
          onSelect('');
        } else {
          onSelect(d.label);
        }
      });
      wrap.appendChild(card);
    }

    return wrap;
  }

  private static renderAreaChart(
    data: ChartDataPoint[],
    selected: string = '',
    onSelect?: (label: string) => void
  ): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'mdui-chart-areachart-container';
    wrap.style.position = 'relative';

    const maxVal = Math.max(...data.map(d => d.value), 1);
    const minVal = Math.min(...data.map(d => d.value), 0);
    const range = maxVal - minVal || 1;

    const width = 450;
    const height = 200;
    const padding = 35;

    const points = data.map((d, i) => {
      const x = padding + (i / Math.max(1, data.length - 1)) * (width - padding * 2);
      const y = height - padding - ((d.value - minVal) / range) * (height - padding * 2);
      return { x, y, ...d };
    });

    const dPath = points.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
    const areaPath = points.length > 0
      ? `${dPath} L ${points[points.length - 1].x} ${height - padding} L ${points[0].x} ${height - padding} Z`
      : '';

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('class', 'mdui-chart-svg');

    svg.innerHTML = `
      <defs>
        <linearGradient id="areaGradFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.55"/>
          <stop offset="100%" stop-color="#3b82f6" stop-opacity="0.05"/>
        </linearGradient>
      </defs>
      ${areaPath ? `<path d="${areaPath}" fill="url(#areaGradFill)" />` : ''}
      <path d="${dPath}" fill="none" stroke="#3b82f6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    `;

    // Tooltip
    const tooltip = document.createElement('div');
    tooltip.className = 'mdui-chart-tooltip mdui-chart-line-tooltip';
    tooltip.style.pointerEvents = 'none';
    wrap.appendChild(tooltip);

    points.forEach((p) => {
      const isSelected = selected === p.label;
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', String(p.x));
      circle.setAttribute('cy', String(p.y));
      circle.setAttribute('r', isSelected ? '7' : '5');
      circle.setAttribute('class', `mdui-chart-point ${isSelected ? 'active' : ''}`);
      circle.setAttribute('fill', isSelected ? '#10b981' : '#3b82f6');
      circle.setAttribute('stroke', '#ffffff');
      circle.setAttribute('stroke-width', '2');
      circle.style.cursor = 'pointer';

      // X Axis Label
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      text.setAttribute('x', String(p.x));
      text.setAttribute('y', String(height - 10));
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('class', `mdui-chart-x-label ${isSelected ? 'active' : ''}`);
      text.textContent = p.label;
      svg.appendChild(text);

      circle.addEventListener('mouseenter', () => {
        const safeLabel = escapeHtml(p.label);
        const safeVal = escapeHtml(String(p.value));
        tooltip.innerHTML = `
          <div class="mdui-chart-tooltip-header">${safeLabel}</div>
          <div class="mdui-chart-tooltip-body">
            <span class="mdui-chart-tooltip-val">${safeVal}</span>
          </div>
        `;
        const leftPct = (p.x / width) * 100;
        const topPct = (p.y / height) * 100;
        MarkdownChartView.positionTooltip(tooltip, leftPct, topPct);
      });

      circle.addEventListener('mouseleave', () => {
        tooltip.classList.remove('visible');
      });

      circle.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onSelect) onSelect(p.label);
      });

      svg.appendChild(circle);
    });

    wrap.appendChild(svg);
    return wrap;
  }

  private static renderPointChart(
    data: ChartDataPoint[],
    selected: string = '',
    onSelect?: (label: string) => void
  ): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'mdui-chart-pointchart-container';
    wrap.style.position = 'relative';

    const maxVal = Math.max(...data.map(d => d.value), 100);
    const minVal = 0;
    const range = maxVal - minVal || 1;

    const width = 450;
    const height = 200;
    const padding = 35;

    const points = data.map((d, i) => {
      const x = padding + (i / Math.max(1, data.length - 1)) * (width - padding * 2);
      const y = height - padding - ((d.value - minVal) / range) * (height - padding * 2);
      return { x, y, ...d };
    });

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('class', 'mdui-chart-svg');

    // Horizontal grid lines
    for (let g = 0; g <= 4; g++) {
      const gy = padding + (g / 4) * (height - padding * 2);
      const gline = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      gline.setAttribute('x1', String(padding));
      gline.setAttribute('x2', String(width - padding));
      gline.setAttribute('y1', String(gy));
      gline.setAttribute('y2', String(gy));
      gline.setAttribute('stroke', 'rgba(148, 163, 184, 0.2)');
      gline.setAttribute('stroke-dasharray', '3 3');
      svg.appendChild(gline);
    }

    // Tooltip
    const tooltip = document.createElement('div');
    tooltip.className = 'mdui-chart-tooltip';
    tooltip.style.pointerEvents = 'none';
    wrap.appendChild(tooltip);

    points.forEach((p) => {
      const isSelected = selected === p.label;
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', String(p.x));
      circle.setAttribute('cy', String(p.y));
      circle.setAttribute('r', isSelected ? '8' : '6');
      circle.setAttribute('class', `mdui-chart-point ${isSelected ? 'active' : ''}`);
      circle.setAttribute('fill', isSelected ? '#10b981' : '#6366f1');
      circle.setAttribute('stroke', '#ffffff');
      circle.setAttribute('stroke-width', '2.5');
      circle.style.cursor = 'pointer';

      // X Axis Label
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      text.setAttribute('x', String(p.x));
      text.setAttribute('y', String(height - 10));
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('class', `mdui-chart-x-label ${isSelected ? 'active' : ''}`);
      text.textContent = p.label;
      svg.appendChild(text);

      circle.addEventListener('mouseenter', () => {
        const safeLabel = escapeHtml(p.label);
        const safeVal = escapeHtml(String(p.value));
        tooltip.innerHTML = `
          <div class="mdui-chart-tooltip-header">${safeLabel}</div>
          <div class="mdui-chart-tooltip-body">
            <span class="mdui-chart-tooltip-val">${safeVal}</span>
          </div>
        `;
        const leftPct = (p.x / width) * 100;
        const topPct = (p.y / height) * 100;
        MarkdownChartView.positionTooltip(tooltip, leftPct, topPct);
      });

      circle.addEventListener('mouseleave', () => {
        tooltip.classList.remove('visible');
      });

      circle.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onSelect) onSelect(p.label);
      });

      svg.appendChild(circle);
    });

    wrap.appendChild(svg);
    return wrap;
  }

  private static renderMultiBarChart(
    data: ChartDataPoint[],
    selected: string = '',
    isSameColor: boolean = false,
    onSelect?: (label: string) => void
  ): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'mdui-chart-barchart-container mdui-chart-multibar';
    wrap.style.position = 'relative';

    const labels = Array.from(new Set(data.map(d => d.label)));
    const seriesNames = Array.from(new Set(data.map(d => d.series || 'Default')));
    const maxVal = Math.max(...data.map(d => d.value), 1);

    const svgWidth = Math.max(380, labels.length * 90 + 50);
    const svgHeight = 230;
    const paddingLeft = 40;
    const paddingBottom = 40;
    const chartHeight = svgHeight - paddingBottom - 20;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${svgWidth} ${svgHeight}`);
    svg.setAttribute('class', 'mdui-chart-svg');

    // Tooltip
    const tooltip = document.createElement('div');
    tooltip.className = 'mdui-chart-tooltip';
    tooltip.style.pointerEvents = 'none';
    wrap.appendChild(tooltip);

    const updateTooltip = (item: ChartDataPoint, label: string, sName: string, barX: number, barY: number, barW: number) => {
      const val = item.value;
      const valDisplay = escapeHtml(item.formattedValue || (Number.isFinite(val) ? val.toLocaleString() : String(val)));
      const safeLabel = escapeHtml(label);
      const safeSName = escapeHtml(sName);
      tooltip.innerHTML = `
        <div class="mdui-chart-tooltip-header">${safeLabel} (${safeSName})</div>
        <div class="mdui-chart-tooltip-body">
          <span class="mdui-chart-tooltip-val">${valDisplay}</span>
        </div>
      `;
      const leftPct = ((barX + barW / 2) / svgWidth) * 100;
      const topPct = (barY / svgHeight) * 100;
      MarkdownChartView.positionTooltip(tooltip, leftPct, topPct);
    };

    const hideTooltip = () => {
      tooltip.classList.remove('visible');
    };

    const groupWidth = (svgWidth - paddingLeft - 20) / labels.length;
    const barWidth = Math.max(14, (groupWidth - 16) / seriesNames.length);

    // Color definitions
    const colors = isSameColor
      ? ['rgba(59, 130, 246, 0.55)', 'rgba(37, 99, 235, 1.0)'] // Unified shades of primary blue
      : ['#3b82f6', '#10b981', '#f59e0b', '#ec4899'];

    const allBarGroups: SVGElement[] = [];

    labels.forEach((label, lIdx) => {
      const groupX = paddingLeft + lIdx * groupWidth;
      const isSelected = selected === label;

      // Group label below
      const labelText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      labelText.setAttribute('x', String(groupX + groupWidth / 2 - 8));
      labelText.setAttribute('y', String(svgHeight - 12));
      labelText.setAttribute('text-anchor', 'middle');
      labelText.setAttribute('class', `mdui-chart-x-label ${isSelected ? 'active' : ''}`);
      labelText.style.pointerEvents = 'none';
      labelText.textContent = label;
      svg.appendChild(labelText);

      seriesNames.forEach((sName, sIdx) => {
        const item = data.find(d => d.label === label && d.series === sName);
        if (!item) return;

        const val = item.value;
        const barH = Math.max(6, (val / maxVal) * chartHeight);
        const barX = groupX + sIdx * barWidth;
        const barY = svgHeight - paddingBottom - barH;
        const seriesColor = colors[sIdx % colors.length];

        // Container group for bar + hit target
        const barG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        barG.setAttribute('class', `mdui-bar-group ${isSelected ? 'active' : ''}`);
        barG.style.cursor = 'pointer';
        allBarGroups.push(barG);

        // Generous vertical hit target to prevent mouseleave jitter on thin/short bars
        const hitRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        hitRect.setAttribute('x', String(barX));
        hitRect.setAttribute('y', '10');
        hitRect.setAttribute('width', String(barWidth));
        hitRect.setAttribute('height', String(svgHeight - paddingBottom - 10));
        hitRect.setAttribute('fill', 'rgba(0, 0, 0, 0.001)');
        hitRect.setAttribute('pointer-events', 'all');
        hitRect.style.pointerEvents = 'all';
        barG.appendChild(hitRect);

        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', String(barX));
        rect.setAttribute('y', String(barY));
        rect.setAttribute('width', String(Math.max(4, barWidth - 4)));
        rect.setAttribute('height', String(barH));
        rect.setAttribute('rx', '4');
        rect.setAttribute('fill', seriesColor); // Retains its series identity, never overwritten with another series' color
        rect.setAttribute('class', `mdui-chart-bar ${isSelected ? 'active' : ''}`);
        rect.style.pointerEvents = 'none';
        rect.style.transition = 'opacity 0.2s ease, filter 0.2s ease, stroke 0.2s ease';
        barG.appendChild(rect);

        const show = () => {
          updateTooltip(item, label, sName, barX, barY, barWidth);
        };

        barG.addEventListener('mouseenter', show);
        barG.addEventListener('mouseleave', hideTooltip);

        // Mobile touch support
        barG.addEventListener('touchstart', () => {
          show();
        }, { passive: true });

        barG.addEventListener('click', (e) => {
          e.stopPropagation();
          const isCurrentlyActive = barG.classList.contains('active');
          allBarGroups.forEach(grp => {
            grp.classList.remove('active');
            grp.querySelector('.mdui-chart-bar')?.classList.remove('active');
          });

          if (isCurrentlyActive) {
            svg.classList.remove('mdui-chart-has-selection');
            hideTooltip();
            if (onSelect) onSelect('');
          } else {
            barG.classList.add('active');
            rect.classList.add('active');
            svg.classList.add('mdui-chart-has-selection');
            show();
            if (onSelect) onSelect(label);
          }
        });

        svg.appendChild(barG);
      });
    });

    svg.addEventListener('mouseleave', hideTooltip);
    wrap.addEventListener('mouseleave', hideTooltip);

    wrap.appendChild(svg);
    return wrap;
  }
}
