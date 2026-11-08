import { resolveVariablePath } from '../entity/MarkdownVariable.js';
import { DateParser } from './DateParser.js';
import { ExpressionEvaluator } from './ExpressionEvaluator.js';

const KNOWN_FILTER_NAMES = new Set([
  'currency',
  'number',
  'decimal',
  'percent',
  'relative',
  'relativetime',
  'countdown',
  'date',
  'date-short',
  'date-long',
  'date-time',
  'phone',
  'uppercase',
  'upper',
  'lowercase',
  'lower',
  'capitalize',
  'list',
  'display',
  'text'
]);

export class TemplateInterpolator {
  /**
   * Cache for numeric-seconds countdown anchors per state object so a plain number
   * of seconds (e.g. `300`) counts down from first observation rather than reading as 1970.
   */
  private static countdownAnchors = new WeakMap<object, Map<string, number>>();

  /**
   * Interpolates expressions inside {{ ... }} within a text string.
   * Uses a balanced scanner so expressions containing `}` (e.g. object literals)
   * or trailing style blocks (`{{ expr }{.bold}`) are matched accurately.
   */
  static interpolate(text: string, state: Record<string, unknown>): string {
    if (!text || !text.includes('{{')) return text;

    let result = '';
    let i = 0;
    const len = text.length;

    while (i < len) {
      const start = text.indexOf('{{', i);
      if (start === -1) {
        result += text.slice(i);
        break;
      }

      result += text.slice(i, start);

      // Scan from start + 2 for matching `}}` (or `}{style}}`) respecting quotes and nested `{}`
      let cursor = start + 2;
      let braceDepth = 0;
      let inQuote: string | null = null;
      let endIdx = -1;

      while (cursor < len) {
        const ch = text[cursor];
        if (inQuote) {
          if (ch === '\\' && cursor + 1 < len) {
            cursor += 2;
            continue;
          }
          if (ch === inQuote) {
            inQuote = null;
          }
          cursor++;
          continue;
        }

        if (ch === '"' || ch === "'") {
          inQuote = ch;
          cursor++;
          continue;
        }

        if (ch === '{') {
          braceDepth++;
          cursor++;
          continue;
        }

        if (ch === '}') {
          if (braceDepth > 0) {
            braceDepth--;
            cursor++;
            continue;
          }
          // At top level of `{{ ...`: check for `}}` or `}{style}`
          if (text[cursor + 1] === '}') {
            endIdx = cursor;
            i = cursor + 2;
            break;
          }
          if (text[cursor + 1] === '{') {
            const closeStyle = text.indexOf('}', cursor + 2);
            if (closeStyle !== -1) {
              endIdx = cursor;
              i = text[closeStyle + 1] === '}' ? closeStyle + 2 : closeStyle + 1;
              break;
            }
          }
        }
        cursor++;
      }

      if (endIdx === -1) {
        result += text.slice(start);
        break;
      }

      const rawExpr = text.slice(start + 2, endIdx).trim();
      result += this.evaluateExpression(rawExpr, state);
    }

    return result;
  }

  /**
   * Splits an interpolation expression on top-level `|` (ignoring `||` logical OR inside expressions,
   * unless `||` is used as the empty-fallback format separator before a filter token).
   */
  private static splitSegments(exprStr: string): string[] {
    const segments: string[] = [];
    let current = '';
    let inQuote: string | null = null;
    let braceDepth = 0;
    let parenDepth = 0;

    for (let i = 0; i < exprStr.length; i++) {
      const ch = exprStr[i];
      if (inQuote) {
        if (ch === '\\' && i + 1 < exprStr.length) {
          current += ch + exprStr[++i];
          continue;
        }
        if (ch === inQuote) inQuote = null;
        current += ch;
        continue;
      }
      if (ch === '"' || ch === "'") {
        inQuote = ch;
        current += ch;
        continue;
      }
      if (ch === '{' || ch === '[') braceDepth++;
      else if (ch === '}' || ch === ']') braceDepth = Math.max(0, braceDepth - 1);
      else if (ch === '(') parenDepth++;
      else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);

      if (ch === '|' && braceDepth === 0 && parenDepth === 0) {
        if (exprStr[i + 1] === '|') {
          // Check if what follows `||` is a format filter or fallback vs logical OR
          const rest = exprStr.slice(i + 2).trim();
          const firstFilterCand = rest.split('|')[0].trim();
          if (this.isKnownFilter(firstFilterCand)) {
            segments.push(current.trim());
            segments.push(''); // empty fallback segment
            current = '';
            i++; // skip second `|`
            continue;
          }
          // Otherwise preserve `||` inside expression
          current += '||';
          i++;
          continue;
        }
        segments.push(current.trim());
        current = '';
        continue;
      }
      current += ch;
    }
    segments.push(current.trim());
    return segments;
  }

  static isKnownFilter(filterStr: string): boolean {
    if (!filterStr) return false;
    const trimmed = filterStr.trim();
    if (trimmed.includes('#')) return true;
    const colonIdx = trimmed.indexOf(':');
    const name = (colonIdx !== -1 ? trimmed.slice(0, colonIdx) : trimmed).trim().toLowerCase();
    return KNOWN_FILTER_NAMES.has(name);
  }

  /**
   * Evaluates an inner expression with optional pipes/filters and arithmetic:
   * e.g. "user.name | Guest"
   * e.g. "price * qty | currency"
   * e.g. "lastSync | relativeTime"
   */
  static evaluateExpression(exprStr: string, state: Record<string, unknown>): string {
    const parts = this.splitSegments(exprStr);
    const mainExpr = parts[0];
    const filters = parts.slice(1);

    let val = ExpressionEvaluator.evaluate(mainExpr, state);
    if (
      val === undefined ||
      (typeof val === 'string' && val === mainExpr && resolveVariablePath(state, mainExpr) === undefined)
    ) {
      val = undefined;
    }

    for (const filter of filters) {
      if (filter === '') continue;
      val = this.applyFilter(val, filter, mainExpr, state);
    }

    if (val === undefined || val === null) {
      return '';
    }
    if (Array.isArray(val)) {
      return `[${val.join(',')}]`;
    }
    if (typeof val === 'object') {
      try {
        return JSON.stringify(val);
      } catch {
        return String(val);
      }
    }
    return String(val);
  }

  /**
   * Applies formatting filters. If the filter is not a known function name,
   * it is treated as a default fallback value (e.g. `{{user.name | Guest}}`).
   */
  private static applyFilter(
    val: unknown,
    filterStr: string,
    exprKey?: string,
    state?: Record<string, unknown>
  ): unknown {
    const trimmedFilter = filterStr.trim();
    const isValEmpty = val === undefined || val === null || val === '';

    // Check `#` pattern mask first (e.g. `(###) ###-####` or `###-##-####`)
    if (trimmedFilter.includes('#') && !trimmedFilter.startsWith('#')) {
      if (isValEmpty) return val;
      return this.applyHashMask(String(val), trimmedFilter);
    }
    if (trimmedFilter.startsWith('#') && /^#[#\-().\s]+$/.test(trimmedFilter)) {
      if (isValEmpty) return val;
      return this.applyHashMask(String(val), trimmedFilter);
    }

    const colonIdx = trimmedFilter.indexOf(':');
    const name = (colonIdx !== -1 ? trimmedFilter.slice(0, colonIdx) : trimmedFilter).trim();
    const argStr = colonIdx !== -1 ? trimmedFilter.slice(colonIdx + 1).trim() : '';
    const lower = name.toLowerCase();

    switch (lower) {
      case 'currency': {
        const num = Number(val);
        if (isValEmpty || isNaN(num)) return val;
        let symbol = '$';
        if (argStr && !argStr.startsWith('.') && !argStr.includes(',')) {
          symbol = argStr;
        }
        return `${symbol}${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      }

      case 'number':
      case 'decimal': {
        const num = Number(val);
        if (isValEmpty || isNaN(num)) return val;
        if (argStr && /^\d+$/.test(argStr)) {
          const decimals = Number(argStr);
          return num.toLocaleString('en-US', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
          });
        }
        return num.toLocaleString('en-US');
      }

      case 'percent': {
        const num = Number(val);
        if (isValEmpty || isNaN(num)) return val;
        const pct = Math.abs(num) <= 1 && num !== 0 ? num * 100 : num;
        if (Number.isInteger(pct)) {
          return `${pct}%`;
        }
        return `${ Number(pct.toFixed(1)) }%`;
      }

      case 'phone': {
        if (isValEmpty) return val;
        return this.formatPhone(String(val));
      }

      case 'relative':
      case 'relativetime': {
        if (isValEmpty) return val;
        const date = DateParser.parse(val as string | number | Date);
        if (!date) return val;
        return this.formatRelativeTime(date);
      }

      case 'countdown': {
        if (isValEmpty) return val;
        const targetDate = this.resolveCountdownTarget(val, exprKey, state);
        if (!targetDate) return val;
        return this.formatCountdown(targetDate);
      }

      case 'date': {
        if (isValEmpty) return val;
        const date = DateParser.parse(val as string | number | Date);
        if (!date) return val;
        return DateParser.format(date, argStr || 'MMM d, yyyy');
      }

      case 'date-short': {
        if (isValEmpty) return val;
        const date = DateParser.parse(val as string | number | Date);
        if (!date) return val;
        return DateParser.format(date, 'M/d/yy');
      }

      case 'date-long': {
        if (isValEmpty) return val;
        const date = DateParser.parse(val as string | number | Date);
        if (!date) return val;
        return DateParser.format(date, 'MMMM d, yyyy');
      }

      case 'date-time': {
        if (isValEmpty) return val;
        const date = DateParser.parse(val as string | number | Date);
        if (!date) return val;
        return DateParser.format(date, 'MMM d, yyyy, h:mm a');
      }

      case 'uppercase':
      case 'upper':
        return String(val ?? '').toUpperCase();

      case 'lowercase':
      case 'lower':
        return String(val ?? '').toLowerCase();

      case 'capitalize': {
        const str = String(val ?? '');
        return str.charAt(0).toUpperCase() + str.slice(1);
      }

      case 'list': {
        return Array.isArray(val) ? val.join(', ') : String(val ?? '');
      }

      case 'display':
      case 'text': {
        if (Array.isArray(val)) return val.join(', ');
        return String(val ?? '');
      }

      default:
        // Treat as fallback value if value is empty
        if (isValEmpty) {
          const unquoted = trimmedFilter.replace(/^['"]|['"]$/g, '');
          const colonMatch = unquoted.match(/:(\.[a-zA-Z]+|[a-zA-Z]+)(?:,(\.[a-zA-Z]+|[a-zA-Z]+))?$/);
          if (colonMatch) {
            return unquoted.slice(0, colonMatch.index!).trim();
          }
          return unquoted;
        }
        return val;
    }
  }

  private static resolveCountdownTarget(
    val: unknown,
    exprKey?: string,
    state?: Record<string, unknown>
  ): Date | null {
    if (val instanceof Date) return isNaN(val.getTime()) ? null : val;

    const num = typeof val === 'number' ? val : (typeof val === 'string' && /^\d+(\.\d+)?$/.test(val.trim()) ? Number(val.trim()) : NaN);
    if (!isNaN(num)) {
      // Plain number of seconds (e.g. 300 for 5 minutes) vs Unix epoch timestamp (> 1e8)
      if (num <= 1e8) {
        if (state && typeof state === 'object') {
          let map = this.countdownAnchors.get(state);
          if (!map) {
            map = new Map<string, number>();
            this.countdownAnchors.set(state, map);
          }
          const cacheKey = `${exprKey || '__anon__'}:${num}`;
          let targetMs = map.get(cacheKey);
          if (targetMs === undefined) {
            targetMs = Date.now() + num * 1000;
            map.set(cacheKey, targetMs);
          }
          return new Date(targetMs);
        }
        return new Date(Date.now() + num * 1000);
      }
      return DateParser.parse(num);
    }

    return DateParser.parse(val as string);
  }

  private static formatPhone(raw: string): string {
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 10) {
      return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    }
    if (digits.length === 11 && digits.startsWith('1')) {
      return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
    }
    return raw;
  }

  private static applyHashMask(raw: string, mask: string): string {
    const clean = raw.replace(/[^a-zA-Z0-9]/g, '');
    let idx = 0;
    let out = '';
    for (let i = 0; i < mask.length; i++) {
      if (mask[i] === '#') {
        if (idx < clean.length) {
          out += clean[idx++];
        } else {
          break;
        }
      } else {
        if (idx < clean.length) {
          out += mask[i];
        }
      }
    }
    return out;
  }

  private static formatRelativeTime(date: Date): string {
    const now = Date.now();
    const diffMs = now - date.getTime();
    const diffSec = Math.round(diffMs / 1000);

    if (Math.abs(diffSec) < 5) {
      return 'just now';
    }

    if (diffSec < 0) {
      const futureSec = Math.abs(diffSec);
      if (futureSec < 60) return `in ${futureSec}s`;
      const futureMin = Math.floor(futureSec / 60);
      if (futureMin < 60) return `in ${futureMin}m`;
      const futureHour = Math.floor(futureMin / 60);
      if (futureHour < 24) return `in ${futureHour}h`;
      const futureDays = Math.floor(futureHour / 24);
      return `in ${futureDays}d`;
    }

    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour}h ago`;
    const diffDays = Math.floor(diffHour / 24);
    return `${diffDays}d ago`;
  }

  private static formatCountdown(targetDate: Date): string {
    const now = Date.now();
    const diffMs = targetDate.getTime() - now;
    if (diffMs <= 0) return '00:00';

    const totalSec = Math.ceil(diffMs / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}
