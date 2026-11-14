import { ParsedBlock } from '@a-mdui/core';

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

    if (block.children) {
      for (const rowBlock of block.children) {
        if (rowBlock.kind === 'tableRow') {
          const isHeader = Boolean(rowBlock.attributes?.isHeader);
          const tr = document.createElement('tr');
          tr.className = isHeader ? 'mdui-table-header-row' : 'mdui-table-row';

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

              if (isHeader) {
                const headerText = cellBlock.rawText?.trim() || frag.textContent?.trim() || `Col ${colIndex + 1}`;
                headers.push(headerText);
                cell.appendChild(frag);
              } else {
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
            tbody.appendChild(tr);
          }
        }
      }
    }

    if (thead.children.length > 0) {
      table.appendChild(thead);
    }
    table.appendChild(tbody);
    wrapper.appendChild(table);

    // Responsive container-aware observer to guarantee card reflow on mobile
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const width = entry.contentRect.width;
          if (width > 0 && width < 600) {
            wrapper.classList.add('mdui-table-compact');
          } else if (width >= 600) {
            wrapper.classList.remove('mdui-table-compact');
          }
        }
      });
      ro.observe(wrapper);
    }

    return wrapper;
  }
}
