/**
 * Multi-format ISO 8601 date parser supporting:
 * - Full ISO timestamps (2026-09-27T18:30:00Z, with milliseconds or offset)
 * - Date-only strings (2026-09-27)
 * - Relative identifiers ('today', 'tomorrow', 'yesterday')
 */
export class DateParser {
  static parse(input: string | Date | number | undefined | null): Date | null {
    if (!input) return null;
    if (input instanceof Date) return isNaN(input.getTime()) ? null : input;
    if (typeof input === 'number') {
      const d = new Date(input);
      return isNaN(d.getTime()) ? null : d;
    }

    const trimmed = input.trim();
    const lower = trimmed.toLowerCase();

    const now = new Date();
    if (lower === 'today' || lower === 'now') {
      return now;
    }
    if (lower === 'tomorrow') {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      return tomorrow;
    }
    if (lower === 'yesterday') {
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      return yesterday;
    }

    // Date-only YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [year, month, day] = trimmed.split('-').map(Number);
      return new Date(year, month - 1, day);
    }

    // Standard parse
    const parsed = new Date(trimmed);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  static format(date: Date, pattern = 'yyyy-MM-dd'): string {
    if (!date || isNaN(date.getTime())) return '';
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const h = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    const s = String(date.getSeconds()).padStart(2, '0');

    return pattern
      .replace(/yyyy/g, String(y))
      .replace(/MM/g, m)
      .replace(/dd/g, d)
      .replace(/HH/g, h)
      .replace(/mm/g, min)
      .replace(/ss/g, s);
  }
}
