import { MarkdownImplicitCloseHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';
import { MarkdownTag } from '../../entity/MarkdownBlockType.js';

export class TableRowHandler implements MarkdownImplicitCloseHandler {
  readonly priority = 14;
  readonly name = 'TableRowHandler';

  private inTable = false;
  private headerRow: string[] | null = null;
  private alignments: ('left' | 'center' | 'right')[] = [];

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    // Strict outer pipes required on both ends
    return trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.length > 1;
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    if (!this.canHandle(line, context)) {
      if (this.inTable) {
        this.close(context);
      }
      return false;
    }

    // Split cells respecting escaped pipes \| and code spans `...`
    const rawCells = this.splitCells(trimmed.slice(1, -1));

    // Check if this is the separator row: | :--- | :---: | ---: |
    const isSeparator = rawCells.every(c => /^:?-+:?$/.test(c));
    if (isSeparator) {
      this.alignments = rawCells.map(c => {
        const leftColon = c.startsWith(':');
        const rightColon = c.endsWith(':');
        if (leftColon && rightColon) return 'center';
        if (rightColon) return 'right';
        return 'left';
      });
      return true;
    }

    if (!this.inTable) {
      context.closeImplicitBlocks(this);
      this.inTable = true;
      this.headerRow = rawCells;
      this.alignments = rawCells.map(() => 'left');

      context.emitTag({
        name: 'table',
        isStart: true,
        attributes: { alignments: this.alignments }
      });

      this.emitRow(rawCells, true, context);
      return true;
    }

    this.emitRow(rawCells, false, context);
    return true;
  }

  private emitRow(cells: string[], isHeader: boolean, context: MarkdownParserContext): void {
    context.emitTag({
      name: 'tableRow',
      isStart: true,
      attributes: { isHeader }
    });

    for (let i = 0; i < cells.length; i++) {
      const align = this.alignments[i] || 'left';
      context.emitTag({
        name: 'tableCell',
        isStart: true,
        attributes: { align, isHeader }
      });
      context.emitTag({
        name: 'paragraph',
        isStart: true,
        text: cells[i]
      });
      context.emitTag({
        name: 'paragraph',
        isStart: false,
        text: cells[i]
      });
      context.emitTag({
        name: 'tableCell',
        isStart: false,
        attributes: { align, isHeader }
      });
    }

    context.emitTag({
      name: 'tableRow',
      isStart: false,
      attributes: { isHeader }
    });
  }

  private splitCells(rowStr: string): string[] {
    const cells: string[] = [];
    let current = '';
    let inCode = false;
    let codeTickCount = 0;
    let escaped = false;

    for (let i = 0; i < rowStr.length; i++) {
      const ch = rowStr[i];

      if (escaped) {
        if (ch === '|') {
          current += '|';
        } else {
          current += '\\' + ch;
        }
        escaped = false;
        continue;
      }

      if (ch === '\\') {
        escaped = true;
        continue;
      }

      if (ch === '`') {
        let count = 1;
        while (i + 1 < rowStr.length && rowStr[i + 1] === '`') {
          count++;
          i++;
        }
        const ticks = '`'.repeat(count);
        current += ticks;

        if (!inCode) {
          inCode = true;
          codeTickCount = count;
        } else if (codeTickCount === count) {
          inCode = false;
          codeTickCount = 0;
        }
        continue;
      }

      if (ch === '|' && !inCode) {
        cells.push(current.trim());
        current = '';
        continue;
      }

      current += ch;
    }

    if (escaped) current += '\\';
    cells.push(current.trim());
    return cells;
  }

  isOpen(): boolean {
    return this.inTable;
  }

  close(context: MarkdownParserContext): MarkdownTag[] {
    if (this.inTable) {
      this.inTable = false;
      this.headerRow = null;
      this.alignments = [];
      const tag: MarkdownTag = { name: 'table', isStart: false };
      context.emitTag(tag);
      return [tag];
    }
    return [];
  }
}
