/**
 * Multi-format ISO 8601 date parser supporting:
 * - Full ISO timestamps (2026-09-27T18:30:00Z, with milliseconds or offset)
 * - Date-only strings (2026-09-27)
 * - Relative identifiers ('today', 'tomorrow', 'yesterday')
 */
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export class DateParser {
  static parse(input: string | Date | number | undefined | null): Date | null {
    if (input === undefined || input === null || input === '') return null;
    if (input instanceof Date) return isNaN(input.getTime()) ? null : input;
    if (typeof input === 'number') {
      if (isNaN(input)) return null;
      // Treat numbers < 1e11 as Unix epoch seconds if > 1e8, otherwise milliseconds
      const ms = input > 1e8 && input < 1e11 ? input * 1000 : input;
      const d = new Date(ms);
      return isNaN(d.getTime()) ? null : d;
    }

    const trimmed = String(input).trim();
    if (!trimmed) return null;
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

    // Numeric string
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      const num = Number(trimmed);
      const ms = num > 1e8 && num < 1e11 ? num * 1000 : num;
      const d = new Date(ms);
      return isNaN(d.getTime()) ? null : d;
    }

    // Date-only YYYY-MM-DD (parse in local timezone so calendar day doesn't shift)
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [year, month, day] = trimmed.split('-').map(Number);
      return new Date(year, month - 1, day);
    }

    // Standard parse
    const parsed = new Date(trimmed);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  static format(date: Date, pattern = 'MMM d, yyyy'): string {
    if (!date || isNaN(date.getTime())) return '';
    const y = date.getFullYear();
    const yy = String(y).slice(-2);
    const monthIdx = date.getMonth();
    const M = String(monthIdx + 1);
    const MM = M.padStart(2, '0');
    const MMM = SHORT_MONTHS[monthIdx];
    const MMMM = LONG_MONTHS[monthIdx];
    const dNum = date.getDate();
    const d = String(dNum);
    const dd = d.padStart(2, '0');
    const H24 = date.getHours();
    const HH = String(H24).padStart(2, '0');
    const h12 = H24 % 12 === 0 ? 12 : H24 % 12;
    const h = String(h12);
    const hh = h.padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    const ss = String(date.getSeconds()).padStart(2, '0');
    const ampm = H24 >= 12 ? 'PM' : 'AM';

    const tokens: Record<string, string> = {
      yyyy: String(y),
      yy,
      MMMM,
      MMM,
      MM,
      M,
      dd,
      d,
      HH,
      hh,
      h,
      mm,
      ss,
      a: ampm
    };

    return pattern.replace(/yyyy|yy|MMMM|MMM|MM|M|dd|d|HH|hh|h|mm|ss|a/g, match => tokens[match] ?? match);
  }
}
