export type TableRowData = string[] | Record<string, string>;

export interface AdaptiveDataViewProps {
  headers: string[];
  rows: TableRowData[];
  compactBreakpoint?: number; // default: 600
  className?: string;
  cardClassName?: string;
}

function normalizeRow(row: TableRowData, headers: string[]): string[] {
  if (Array.isArray(row)) return row;
  return headers.map(header => row[header] ?? '—');
}

export class AdaptiveDataView {
  static render(props: AdaptiveDataViewProps): HTMLElement {
    const {
      headers,
      rows,
      compactBreakpoint = 600,
      className = '',
      cardClassName = ''
    } = props;

    const container = document.createElement('div');
    container.className = `mdui-adaptive-data-view ${className}`.trim();
    container.style.width = '100%';

    const normalizedRows = rows.map(r => normalizeRow(r, headers));

    // Wide Table View
    const tableWrap = document.createElement('div');
    tableWrap.className = 'mdui-table-wrapper';
    const table = document.createElement('table');
    table.className = 'mdui-table';

    const thead = document.createElement('thead');
    thead.className = 'mdui-table-thead';
    const headerTr = document.createElement('tr');
    headerTr.className = 'mdui-table-header-row';

    headers.forEach(h => {
      const th = document.createElement('th');
      th.className = 'mdui-table-th';
      th.textContent = h;
      headerTr.appendChild(th);
    });
    thead.appendChild(headerTr);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    tbody.className = 'mdui-table-tbody';

    normalizedRows.forEach(row => {
      const tr = document.createElement('tr');
      tr.className = 'mdui-table-row';
      headers.forEach((h, colIdx) => {
        const td = document.createElement('td');
        td.className = 'mdui-table-td';
        td.setAttribute('data-header', h);
        const cellSpan = document.createElement('span');
        cellSpan.className = 'mdui-table-cell-content';
        cellSpan.textContent = row[colIdx] ?? '—';
        td.appendChild(cellSpan);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    tableWrap.appendChild(table);

    // Compact Card Stack View
    const cardStack = document.createElement('div');
    cardStack.className = `mdui-card-stack ${cardClassName}`.trim();

    normalizedRows.forEach(row => {
      const card = document.createElement('div');
      card.className = 'mdui-data-card';

      const firstHeader = headers[0] ?? '';
      const firstVal = row[0] ?? '';

      if (firstVal) {
        const cardTitle = document.createElement('div');
        cardTitle.className = 'mdui-data-card-title';

        const valSpan = document.createElement('span');
        valSpan.className = 'mdui-data-card-main-val';
        valSpan.textContent = firstVal;

        const badgeSpan = document.createElement('span');
        badgeSpan.className = 'mdui-data-card-badge';
        badgeSpan.textContent = firstHeader;

        cardTitle.appendChild(valSpan);
        cardTitle.appendChild(badgeSpan);
        card.appendChild(cardTitle);
      }

      const rowsContainer = document.createElement('div');
      rowsContainer.className = 'mdui-data-card-rows';

      for (let i = 1; i < headers.length; i++) {
        const itemRow = document.createElement('div');
        itemRow.className = 'mdui-data-card-item';

        const label = document.createElement('span');
        label.className = 'mdui-data-card-label';
        label.textContent = headers[i];

        const value = document.createElement('span');
        value.className = 'mdui-data-card-value';
        value.textContent = row[i] ?? '—';

        itemRow.appendChild(label);
        itemRow.appendChild(value);
        rowsContainer.appendChild(itemRow);
      }

      card.appendChild(rowsContainer);
      cardStack.appendChild(card);
    });

    container.appendChild(tableWrap);
    container.appendChild(cardStack);

    // Observer to toggle active view
    const updateView = (width: number) => {
      if (width < compactBreakpoint) {
        tableWrap.style.display = 'none';
        cardStack.style.display = 'flex';
      } else {
        tableWrap.style.display = 'block';
        cardStack.style.display = 'none';
      }
    };

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(entries => {
        for (const entry of entries) {
          updateView(entry.contentRect.width);
        }
      });
      observer.observe(container);
    } else {
      updateView(window.innerWidth);
    }

    return container;
  }
}
