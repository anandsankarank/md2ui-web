import { resolveVariablePath } from '../entity/MarkdownVariable.js';
import { DateParser } from './DateParser.js';
import { ExpressionEvaluator } from './ExpressionEvaluator.js';

export class TemplateInterpolator {
  /**
   * Interpolates expressions inside {{ ... }} within a text string.
   */
  static interpolate(text: string, state: Record<string, unknown>): string {
    if (!text || !text.includes('{{')) return text;

    return text.replace(/\{\{([^}]+)\}\}/g, (_, rawExpr) => {
      return this.evaluateExpression(rawExpr.trim(), state);
    });
  }

  /**
   * Evaluates an inner expression with optional pipes/filters and arithmetic:
   * e.g. "user.name | Guest"
   * e.g. "price * qty | currency"
   * e.g. "lastSync | relativeTime"
   */
  static evaluateExpression(exprStr: string, state: Record<string, unknown>): string {
    const parts = exprStr.split('|').map(p => p.trim());
    const mainExpr = parts[0];
    const filters = parts.slice(1);

    let val = ExpressionEvaluator.evaluate(mainExpr, state);
    if (val === undefined || (typeof val === 'string' && val === mainExpr && resolveVariablePath(state, mainExpr) === undefined)) {
      // If unresolved identifier, check fallback filter
      val = undefined;
    }

    for (const filter of filters) {
      val = this.applyFilter(val, filter);
    }

    if (val === undefined || val === null) {
      return '';
    }
    if (Array.isArray(val)) {
      return `[${val.join(',')}]`;
    }
    return String(val);
  }

  /**
   * Evaluates simple arithmetic: price * qty, a + b, count - 1
   */
  private static evaluateArithmetic(expr: string, state: Record<string, unknown>): unknown {
    const trimmed = expr.trim();

    // Check if there is an operator *, /, +, -
    const mathMatch = trimmed.match(/^([\w.]+)\s*([\+\-\*\/])\s*([\w.]+|\d+(?:\.\d+)?)$/);
    if (mathMatch) {
      const leftKey = mathMatch[1];
      const op = mathMatch[2];
      const rightKeyOrNum = mathMatch[3];

      let leftVal = resolveVariablePath(state, leftKey);
      if (leftVal === undefined && !isNaN(Number(leftKey))) {
        leftVal = Number(leftKey);
      }
      const numLeft = Number(leftVal);

      let rightVal = resolveVariablePath(state, rightKeyOrNum);
      if (rightVal === undefined && !isNaN(Number(rightKeyOrNum))) {
        rightVal = Number(rightKeyOrNum);
      }
      const numRight = Number(rightVal);

      if (!isNaN(numLeft) && !isNaN(numRight)) {
        switch (op) {
          case '+':
            return numLeft + numRight;
          case '-':
            return numLeft - numRight;
          case '*':
            return numLeft * numRight;
          case '/':
            return numRight !== 0 ? numLeft / numRight : 0;
        }
      }
    }

    // Direct variable resolution
    const resolved = resolveVariablePath(state, trimmed);
    if (resolved !== undefined) return resolved;

    // Check if literal number
    if (!isNaN(Number(trimmed)) && trimmed !== '') {
      return Number(trimmed);
    }

    // If it's a quoted string literal
    if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
      return trimmed.slice(1, -1);
    }

    // It was a missing variable identifier
    return undefined;
  }

  /**
   * Applies formatting filters. If the filter is not a known function name,
   * it is treated as a default fallback value (e.g. `{{user.name | Guest}}`).
   */
  private static applyFilter(val: unknown, filterStr: string): unknown {
    const [name, ...args] = filterStr.split(':').map(s => s.trim());
    const lower = name.toLowerCase();

    // If val is missing/empty and filter is a fallback value
    const isValEmpty = val === undefined || val === null || val === '';

    switch (lower) {
      case 'currency': {
        const num = Number(val);
        if (isNaN(num)) return val;
        let symbol = '$';
        if (args[0] && !args[0].startsWith('.') && !args[0].includes(',')) {
          symbol = args[0];
        }
        return `${symbol}${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      }

      case 'number': {
        const num = Number(val);
        if (isNaN(num)) return val;
        return num.toLocaleString('en-US');
      }

      case 'percent': {
        const num = Number(val);
        if (isNaN(num)) return val;
        return `${num.toFixed(1)}%`;
      }

      case 'relative':
      case 'relativetime': {
        const date = DateParser.parse(val as string);
        if (!date) return val;
        return this.formatRelativeTime(date);
      }

      case 'countdown': {
        const date = DateParser.parse(val as string);
        if (!date) return val;
        return this.formatCountdown(date);
      }

      case 'date': {
        const date = DateParser.parse(val as string);
        if (!date) return val;
        return DateParser.format(date, args[0] || 'yyyy-MM-dd');
      }

      case 'uppercase':
        return String(val ?? '').toUpperCase();

      case 'lowercase':
        return String(val ?? '').toLowerCase();

      case 'capitalize': {
        const str = String(val ?? '');
        return str.charAt(0).toUpperCase() + str.slice(1);
      }

      case 'list': {
        return Array.isArray(val) ? val.join(', ') : String(val ?? '');
      }

      default:
        // Treat as fallback value if value is empty
        if (isValEmpty) {
          const colonMatch = filterStr.match(/:(\.[a-zA-Z]+|[a-zA-Z]+)(?:,(\.[a-zA-Z]+|[a-zA-Z]+))?$/);
          if (colonMatch) {
            return filterStr.slice(0, colonMatch.index!).trim();
          }
          return filterStr;
        }
        return val;
    }
  }

  private static formatRelativeTime(date: Date): string {
    const now = Date.now();
    const diffMs = now - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);

    if (diffSec < 60) return `${Math.max(1, diffSec)}s ago`;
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

    const totalSec = Math.floor(diffMs / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}
