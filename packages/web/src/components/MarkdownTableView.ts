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

    if (block.children) {
      for (const rowBlock of block.children) {
        if (rowBlock.kind === 'tableRow') {
          const isHeader = Boolean(rowBlock.attributes?.isHeader);
          const tr = document.createElement('tr');

          if (rowBlock.children) {
            for (const cellBlock of rowBlock.children) {
              const cellTag = isHeader ? 'th' : 'td';
              const cell = document.createElement(cellTag);

              if (cellBlock.attributes?.align) {
                cell.style.textAlign = cellBlock.attributes.align;
              }

              // Render inner paragraph spans
              if (cellBlock.children && cellBlock.children.length > 0) {
                for (const p of cellBlock.children) {
                  cell.appendChild(renderSpans(p));
                }
              } else if (cellBlock.rawText) {
                cell.appendChild(renderSpans(cellBlock));
              }

              tr.appendChild(cell);
            }
          }

          table.appendChild(tr);
        }
      }
    }

    wrapper.appendChild(table);
    return wrapper;
  }
}
