import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';
import { flattenVariables } from '../../entity/MarkdownVariable.js';
import { ExpressionEvaluator } from '../../utility/ExpressionEvaluator.js';

export class DataVariableHandler implements MarkdownLineHandler {
  readonly priority = 3;
  readonly name = 'DataVariableHandler';

  private activeKey: string | null = null;
  private buffer: string[] = [];
  private openParens = 0;

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    if (this.activeKey) return true;
    return /^@[\w.]+\s*\(/.test(trimmed);
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();

    if (this.activeKey) {
      this.buffer.push(line);
      this.countParens(line);
      if (this.openParens <= 0) {
        this.commitVariable(context);
      }
      return true;
    }

    const match = trimmed.match(/^@([\w.]+)\s*\((.*)$/);
    if (match) {
      this.activeKey = match[1];
      const rest = match[2];
      this.buffer = [rest];
      this.openParens = 1;
      this.countParens(rest);

      if (this.openParens <= 0) {
        this.commitVariable(context);
      }
      return true;
    }

    return false;
  }

  private countParens(str: string): void {
    let inQuote: string | null = null;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (inQuote) {
        if (ch === '\\') {
          i++; // skip escaped char inside quoted string
        } else if (ch === inQuote) {
          inQuote = null;
        }
        continue;
      }
      if (ch === '"' || ch === "'") {
        inQuote = ch;
      } else if (ch === '(') {
        this.openParens++;
      } else if (ch === ')') {
        this.openParens--;
      }
    }
  }

  private commitVariable(context: MarkdownParserContext): void {
    if (!this.activeKey) return;
    let fullStr = this.buffer.join('\n').trim();
    if (fullStr.endsWith(')')) {
      fullStr = fullStr.slice(0, -1).trim();
    }

    let parsedVal: unknown = fullStr;
    try {
      parsedVal = JSON.parse(fullStr);
    } catch {
      if (fullStr === 'true') parsedVal = true;
      else if (fullStr === 'false') parsedVal = false;
      else if (!isNaN(Number(fullStr)) && fullStr !== '') parsedVal = Number(fullStr);
      else if (fullStr.startsWith('[') && fullStr.endsWith(']')) {
        parsedVal = fullStr.slice(1, -1).split(',').map(s => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
      } else {
        const stateProxy = new Proxy({}, {
          get: (_, prop: string) => context.getVariable(prop),
          has: (_, prop: string) => context.getVariable(prop) !== undefined
        });

        // Do not misparse ISO 8601 dates (e.g. 1979-06-21, 2026-12-20T10:00:00Z) or
        // bare hyphenated identifiers/slugs (e.g. task-1, ship-ground) as arithmetic subtraction.
        const isIsoDate = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(fullStr);
        const isHyphenSlug =
          /^[a-zA-Z][\w]*(?:-[a-zA-Z0-9_]+)+$/.test(fullStr) &&
          context.getVariable(fullStr.split('-')[0]) === undefined;

        const hasOperatorsOrCalls =
          !isIsoDate &&
          !isHyphenSlug &&
          /[+\-*/%?:<>=]|case\(|round\(|floor\(|ceil\(|\.count|\.length|\.completedCount|\.pendingCount/.test(fullStr);
        const referencesExistingVar = Boolean(context.getVariable(fullStr) !== undefined);

        if (hasOperatorsOrCalls || referencesExistingVar) {
          const existingComputed = (context.getVariable('__computed_vars__') as Record<string, string>) || {};
          existingComputed[this.activeKey] = fullStr;
          context.setVariable('__computed_vars__', { ...existingComputed });

          const evalRes = ExpressionEvaluator.evaluate(fullStr, stateProxy);
          if (evalRes !== undefined) {
            parsedVal = evalRes;
          } else {
            parsedVal = fullStr.replace(/^['"]|['"]$/g, '');
          }
        } else {
          // Plain unquoted or quoted string (e.g. "Sarah Chen", "cart", "shipGround")
          parsedVal = fullStr.replace(/^['"]|['"]$/g, '');
        }
      }
    }

    // RFC §6.7 & §9: Host state takes precedence over in-document defaults.
    if (context.getVariable(this.activeKey) === undefined) {
      context.setVariable(this.activeKey, parsedVal);

      if (parsedVal && typeof parsedVal === 'object' && !Array.isArray(parsedVal)) {
        const flattened = flattenVariables(parsedVal as Record<string, unknown>, this.activeKey);
        for (const [k, v] of Object.entries(flattened)) {
          if (context.getVariable(k) === undefined) {
            context.setVariable(k, v);
          }
        }
      }
    }

    this.activeKey = null;
    this.buffer = [];
    this.openParens = 0;
  }

  finalize(context: MarkdownParserContext): void {
    if (this.activeKey) {
      this.commitVariable(context);
    }
  }

  reset(): void {
    this.activeKey = null;
    this.buffer = [];
    this.openParens = 0;
  }
}
