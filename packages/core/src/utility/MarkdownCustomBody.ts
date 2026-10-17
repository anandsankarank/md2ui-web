/**
 * Unified MarkdownCustomBody container for custom element content
 * across Groups, Actions, and Form Inputs (ADR 009 & Section 6.4).
 */
export class MarkdownCustomBody {
  readonly raw: string;

  constructor(raw = '') {
    this.raw = raw;
  }

  /**
   * Raw lines preserving exact whitespace and empty lines.
   */
  get lines(): string[] {
    return this.raw.split('\n');
  }

  /**
   * Cleaned line arrays filtering empty lines and comment markers (#, //).
   */
  get trimmedLines(): string[] {
    return this.lines
      .map(line => line.trim())
      .filter(line => line.length > 0 && !line.startsWith('#') && !line.startsWith('//'));
  }

  /**
   * Pre-parsed dictionary from lines matching `key: value`.
   */
  get keyValues(): Record<string, string> {
    const dict: Record<string, string> = {};
    for (const line of this.trimmedLines) {
      const idx = line.indexOf(':');
      if (idx !== -1) {
        const key = line.slice(0, idx).trim();
        const value = line.slice(idx + 1).trim();
        dict[key] = value;
      }
    }
    return dict;
  }

  /**
   * 2D matrix of delimited rows (CSV, TSV, or pipe-delimited).
   */
  table(delimiter?: string): string[][] {
    const lines = this.trimmedLines;
    if (lines.length === 0) return [];

    let delim = delimiter;
    if (!delim) {
      const firstLine = lines[0];
      if (firstLine.includes('|')) delim = '|';
      else if (firstLine.includes('\t')) delim = '\t';
      else if (firstLine.includes(',')) delim = ',';
      else delim = ' ';
    }

    return lines.map(line => {
      let parts = line.split(delim);
      if (delim === '|') {
        // Strip leading/trailing empty cells from pipe tables
        if (parts[0].trim() === '') parts.shift();
        if (parts.length > 0 && parts[parts.length - 1].trim() === '') parts.pop();
      }
      return parts.map(p => p.trim());
    });
  }

  /**
   * Safe JSON deserialization.
   */
  decodeJSON<T = unknown>(): T | null {
    try {
      const trimmed = this.raw.trim();
      if (!trimmed) return null;
      return JSON.parse(trimmed) as T;
    } catch {
      return null;
    }
  }
}
