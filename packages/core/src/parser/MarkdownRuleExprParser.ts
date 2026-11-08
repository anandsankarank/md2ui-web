import { MarkdownRuleExpr } from '../entity/MarkdownRuleExpr.js';

const SAFE_REGEX_CACHE = new Map<string, RegExp>();
const RULE_EXPR_CACHE = new Map<string, MarkdownRuleExpr>();
const MAX_CACHE_ENTRIES = 512;
const REDOS_NESTED_QUANTIFIER_RE = /\([^)]*[+*][^)]*\)[+*?]/;
const NEVER_MATCH_RE = /(?!)/;

export function createSafeRegExp(pattern: string): RegExp {
  if (!pattern || pattern.length > 512) {
    return NEVER_MATCH_RE;
  }
  const cached = SAFE_REGEX_CACHE.get(pattern);
  if (cached) {
    return cached;
  }
  // Guard against nested catastrophic backtracking quantifiers such as (a+)+ or (.*)+
  if (REDOS_NESTED_QUANTIFIER_RE.test(pattern)) {
    return NEVER_MATCH_RE;
  }
  try {
    const compiled = new RegExp(pattern);
    if (SAFE_REGEX_CACHE.size >= MAX_CACHE_ENTRIES) {
      SAFE_REGEX_CACHE.clear();
    }
    SAFE_REGEX_CACHE.set(pattern, compiled);
    return compiled;
  } catch {
    return NEVER_MATCH_RE;
  }
}

export interface Token {
  type: 'OP' | 'WORD' | 'STRING' | 'LIST' | 'REGEX' | 'COMMA';
  value: string;
}

/**
 * Parser for rule and conditional expressions:
 * Examples:
 *   isPro
 *   !isLoading
 *   isPro and tier in [gold, platinum]
 *   age >= 18
 *   role == 'admin' or role == 'editor'
 *   status != "done"
 *   empty
 *   empty(skills)
 *   !empty(skills)
 *   length < 3
 *   length(skills) < 2
 *   length <= length(jobTitle)
 *   !matches("^[a-zA-Z ]+$")
 *   jobTitle~!=^[a-zA-Z ]+$
 *   confirmPassword != password
 */
export class MarkdownRuleExprParser {
  static parse(input: string): MarkdownRuleExpr {
    const trimmed = input.trim();
    if (!trimmed) {
      return { kind: 'truthy', field: '' };
    }
    const cached = RULE_EXPR_CACHE.get(trimmed);
    if (cached) {
      return cached;
    }
    const tokens = this.tokenize(trimmed);
    if (tokens.length === 0) {
      return { kind: 'truthy', field: '' };
    }
    const parser = new ExprParser(tokens);
    const parsed = parser.parseOr();
    if (RULE_EXPR_CACHE.size >= MAX_CACHE_ENTRIES) {
      RULE_EXPR_CACHE.clear();
    }
    RULE_EXPR_CACHE.set(trimmed, parsed);
    return parsed;
  }

  private static tokenize(input: string): Token[] {
    const tokens: Token[] = [];
    let i = 0;
    const len = input.length;

    while (i < len) {
      const ch = input[i];

      // Whitespace
      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      // Three-character operators
      if (input.slice(i, i + 3) === '!=@') {
        tokens.push({ type: 'OP', value: '!=@' });
        i += 3;
        continue;
      }

      if (input.slice(i, i + 3) === '~!=') {
        tokens.push({ type: 'OP', value: '~!=' });
        i += 3;
        while (i < len && /\s/.test(input[i])) i++;
        let pat = '';
        if (i < len && (input[i] === '"' || input[i] === "'")) {
          const q = input[i++];
          while (i < len && input[i] !== q) pat += input[i++];
          i++;
        } else if (i < len && input[i] === '/') {
          i++;
          while (i < len && input[i] !== '/') pat += input[i++];
          i++;
        } else {
          let inBracket = false;
          while (i < len) {
            if (input[i] === '[') inBracket = true;
            else if (input[i] === ']') inBracket = false;
            else if (/\s/.test(input[i]) && !inBracket) break;
            pat += input[i++];
          }
        }
        tokens.push({ type: 'STRING', value: pat });
        continue;
      }

      // Two-character operators
      const two = input.slice(i, i + 2);
      if (two === '&&' || two === '||' || two === '==' || two === '!=' || two === '<=' || two === '>=' || two === '=@' || two === '~=') {
        tokens.push({ type: 'OP', value: two });
        i += 2;
        continue;
      }

      // Comma
      if (ch === ',') {
        tokens.push({ type: 'COMMA', value: ',' });
        i++;
        continue;
      }

      // Single-character operators
      if (ch === '(' || ch === ')' || ch === '!' || ch === '<' || ch === '>' || ch === '=' || ch === '#' || ch === '%') {
        tokens.push({ type: 'OP', value: ch });
        i++;
        continue;
      }

      // List literal [a, b, c]
      if (ch === '[') {
        const end = input.indexOf(']', i);
        if (end !== -1) {
          const content = input.slice(i + 1, end);
          tokens.push({ type: 'LIST', value: content });
          i = end + 1;
          continue;
        }
      }

      // Regex /pattern/
      if (ch === '/' && input.indexOf('/', i + 1) !== -1) {
        const end = input.indexOf('/', i + 1);
        tokens.push({ type: 'REGEX', value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }

      // String literal
      if (ch === '"' || ch === "'") {
        const quote = ch;
        i++;
        let str = '';
        while (i < len && input[i] !== quote) {
          if (input[i] === '\\' && i + 1 < len) {
            if (input[i + 1] === quote || input[i + 1] === '\\') {
              i++;
              str += input[i];
            } else {
              str += input[i++];
              str += input[i];
            }
          } else {
            str += input[i];
          }
          i++;
        }
        i++; // skip closing quote
        tokens.push({ type: 'STRING', value: str });
        continue;
      }

      // Identifier / number / keyword
      let word = '';
      while (i < len && !/\s|[()!<>=\[\],~%#]/.test(input[i])) {
        word += input[i];
        i++;
      }

      const lower = word.toLowerCase();
      if (lower === 'and') {
        tokens.push({ type: 'OP', value: 'and' });
      } else if (lower === 'or') {
        tokens.push({ type: 'OP', value: 'or' });
      } else if (lower === 'not') {
        let peekIdx = i;
        while (peekIdx < len && /\s/.test(input[peekIdx])) peekIdx++;
        if (input.slice(peekIdx, peekIdx + 2).toLowerCase() === 'in' && (peekIdx + 2 >= len || /\s|[()!<>=\[\],~]/.test(input[peekIdx + 2]))) {
          i = peekIdx + 2;
          tokens.push({ type: 'OP', value: 'not in' });
        } else {
          tokens.push({ type: 'OP', value: '!' });
        }
      } else if (lower === 'in') {
        tokens.push({ type: 'OP', value: 'in' });
      } else if (word.length > 0) {
        tokens.push({ type: 'WORD', value: word });
      } else {
        i++;
      }
    }

    return tokens;
  }
}

class ExprParser {
  private pos = 0;

  constructor(private tokens: Token[]) {}

  parseOr(): MarkdownRuleExpr {
    let left = this.parseAnd();

    while (this.matchOp('or') || this.matchOp('||')) {
      const right = this.parseAnd();
      left = { kind: 'or', left, right };
    }

    return left;
  }

  parseAnd(): MarkdownRuleExpr {
    let left = this.parseUnary();

    while (this.matchOp('and') || this.matchOp('&&')) {
      const right = this.parseUnary();
      left = { kind: 'and', left, right };
    }

    return left;
  }

  parseUnary(): MarkdownRuleExpr {
    if (this.matchOp('!') || this.matchOp('not')) {
      const expr = this.parseUnary();
      return { kind: 'not', expr };
    }
    return this.parsePrimary();
  }

  parsePrimary(): MarkdownRuleExpr {
    const token = this.peek();
    if (!token) {
      return { kind: 'truthy', field: '' };
    }

    // RFC §7.1 requirement: Left-hand operand must not be a quoted string
    if (token.type === 'STRING') {
      throw new Error(`Invalid rule syntax: left-hand operand must be a bare field identifier, got '${token.value}'`);
    }

    // RFC §7.1: Boolean literals true / false
    if (token.type === 'WORD' && (token.value.toLowerCase() === 'true' || token.value.toLowerCase() === 'false')) {
      this.consume();
      return { kind: 'booleanLiteral', value: token.value.toLowerCase() === 'true' };
    }

    // Parentheses ( ... )
    if (token.type === 'OP' && token.value === '(') {
      this.consume();
      const expr = this.parseOr();
      if (this.matchOp(')')) {
        // closed paren
      }
      return expr;
    }

    // 1. empty or empty(field)
    if (token.type === 'WORD' && token.value === 'empty') {
      this.consume();
      if (this.peek()?.type === 'OP' && this.peek()?.value === '(') {
        this.consume(); // '('
        const fieldToken = this.consume();
        if (this.peek()?.type === 'OP' && this.peek()?.value === ')') {
          this.consume(); // ')'
        }
        return { kind: 'empty', field: fieldToken?.value };
      }
      return { kind: 'empty' };
    }

    // 2. matches("pattern") or matches(field, "pattern") or matches(field, ^[A-Z]{3}$)
    if (token.type === 'WORD' && token.value === 'matches') {
      this.consume();
      if (this.peek()?.type === 'OP' && this.peek()?.value === '(') {
        this.consume(); // '('
        const firstArg = this.consume();
        let field: string | undefined;
        let patternStr = firstArg?.value || '';

        if (this.peek()?.type === 'COMMA') {
          this.consume(); // ','
          const patParts: string[] = [];
          while (this.peek() && !(this.peek()?.type === 'OP' && this.peek()?.value === ')')) {
            const tok = this.consume()!;
            if (tok.type === 'LIST') {
              patParts.push(`[${tok.value}]`);
            } else {
              patParts.push(tok.value);
            }
          }
          field = firstArg?.value;
          patternStr = patParts.join('');
        } else {
          while (this.peek() && !(this.peek()?.type === 'OP' && this.peek()?.value === ')')) {
            const tok = this.consume()!;
            if (tok.type === 'LIST') {
              patternStr += `[${tok.value}]`;
            } else {
              patternStr += tok.value;
            }
          }
        }

        if (this.peek()?.type === 'OP' && this.peek()?.value === ')') {
          this.consume(); // ')'
        }

        return { kind: 'matches', field, pattern: createSafeRegExp(patternStr) };
      }
    }

    // 3. length or length(field)
    if (token.type === 'WORD' && token.value === 'length') {
      this.consume();
      let targetField: string | undefined;
      if (this.peek()?.type === 'OP' && this.peek()?.value === '(') {
        this.consume(); // '('
        const fToken = this.consume();
        targetField = fToken?.value;
        if (this.peek()?.type === 'OP' && this.peek()?.value === ')') {
          this.consume(); // ')'
        }
      }

      // Check comparison operator
      const next = this.peek();
      if (next && next.type === 'OP' && ['<', '<=', '>', '>=', '==', '!='].includes(next.value)) {
        const op = this.consume()!.value as '<' | '<=' | '>' | '>=' | '==' | '!=';
        const rightToken = this.peek();
        if (rightToken && rightToken.type === 'WORD' && rightToken.value === 'length') {
          this.consume(); // 'length'
          if (this.peek()?.type === 'OP' && this.peek()?.value === '(') {
            this.consume(); // '('
            const otherF = this.consume()?.value || '';
            if (this.peek()?.type === 'OP' && this.peek()?.value === ')') {
              this.consume(); // ')'
            }
            return { kind: 'lengthCompare', field: targetField, op, target: { field: otherF } };
          }
        }
        const numToken = this.consume();
        const num = Number(numToken?.value ?? 0);
        return { kind: 'lengthCompare', field: targetField, op, target: num };
      }

      return { kind: 'lengthCompare', field: targetField, op: '>', target: 0 };
    }

    // 4. Other words / identifiers / comparisons
    if (token.type === 'WORD') {
      const field = this.consume()!.value;

      // Lookahead for operator
      const next = this.peek();
      if (next && next.type === 'OP') {
        const op = next.value;

        // ~!= regex mismatch empty-safe
        if (op === '~!=') {
          this.consume();
          const target = this.consume();
          return { kind: 'regexMismatchEmptySafe', field, pattern: createSafeRegExp(target?.value || '') };
        }

        if (op === '==' || op === '=') {
          this.consume();
          const target = this.consume();
          if (target?.type === 'LIST') {
            const values = target.value.split(',').map(s => s.trim().replace(/^['"]|['"]$/g, ''));
            return { kind: 'inSet', field, values };
          }
          if (target?.type === 'STRING') {
            return { kind: 'equals', field, value: target.value };
          }
          if (target && !isNaN(Number(target.value))) {
            return { kind: 'equals', field, value: target.value };
          }
          return { kind: 'compareFields', lhs: field, op: '==', rhs: target ? target.value : '' };
        }

        if (op === '!=') {
          this.consume();
          const target = this.consume();
          if (target?.type === 'LIST') {
            const values = target.value.split(',').map(s => s.trim().replace(/^['"]|['"]$/g, ''));
            return { kind: 'notInSet', field, values };
          }
          if (target?.type === 'STRING') {
            return { kind: 'notEquals', field, value: target.value };
          }
          if (target && !isNaN(Number(target.value))) {
            return { kind: 'notEquals', field, value: target.value };
          }
          return { kind: 'compareFields', lhs: field, op: '!=', rhs: target ? target.value : '' };
        }

        if (op === '<') {
          this.consume();
          const target = this.consume();
          if (target && !isNaN(Number(target.value))) {
            return { kind: 'numericLT', field, value: Number(target.value) };
          }
          return { kind: 'compareFields', lhs: field, op: '<', rhs: target ? target.value : '' };
        }

        if (op === '<=') {
          this.consume();
          const target = this.consume();
          if (target && !isNaN(Number(target.value))) {
            return { kind: 'numericLTE', field, value: Number(target.value) };
          }
          return { kind: 'compareFields', lhs: field, op: '<=', rhs: target ? target.value : '' };
        }

        if (op === '>') {
          this.consume();
          const target = this.consume();
          if (target && !isNaN(Number(target.value))) {
            return { kind: 'numericGT', field, value: Number(target.value) };
          }
          return { kind: 'compareFields', lhs: field, op: '>', rhs: target ? target.value : '' };
        }

        if (op === '>=') {
          this.consume();
          const target = this.consume();
          if (target && !isNaN(Number(target.value))) {
            return { kind: 'numericGTE', field, value: Number(target.value) };
          }
          return { kind: 'compareFields', lhs: field, op: '>=', rhs: target ? target.value : '' };
        }

        if (op === 'in') {
          this.consume();
          const target = this.consume();
          let values: string[] = [];
          if (target && target.type === 'LIST') {
            values = target.value.split(',').map(s => s.trim().replace(/^['"]|['"]$/g, ''));
          } else if (target) {
            values = [target.value];
          }
          return { kind: 'inSet', field, values };
        }

        if (op === 'not in') {
          this.consume();
          const target = this.consume();
          let values: string[] = [];
          if (target && target.type === 'LIST') {
            values = target.value.split(',').map(s => s.trim().replace(/^['"]|['"]$/g, ''));
          } else if (target) {
            values = [target.value];
          }
          return { kind: 'notInSet', field, values };
        }

        // Cross-field =@ and !=@ (RFC §7.1)
        if (op === '=@') {
          this.consume();
          const target = this.consume();
          return { kind: 'equalsField', lhs: field, rhs: target ? target.value : '' };
        }

        if (op === '!=@') {
          this.consume();
          const target = this.consume();
          return { kind: 'notEqualsField', lhs: field, rhs: target ? target.value : '' };
        }

        // Regex match ~= (RFC §7.1)
        if (op === '~=') {
          this.consume();
          const target = this.consume();
          return { kind: 'regexMatch', field, pattern: createSafeRegExp(target ? target.value : '') };
        }

        // Selection count # (RFC §7.1: field # [op] integer)
        if (op === '#') {
          this.consume();
          let cmpOp: '=' | '==' | '!=' | '<' | '<=' | '>' | '>=' = '=';
          const nextOp = this.peek();
          if (nextOp && nextOp.type === 'OP') {
            cmpOp = this.consume()!.value as any;
          }
          const numToken = this.consume();
          const count = Number(numToken?.value ?? 0);
          return { kind: 'countCompare', field, op: cmpOp, count };
        }

        // Modulo % (RFC §7.1: field % integer [op] integer)
        if (op === '%') {
          this.consume();
          const modToken = this.consume();
          const mod = Number(modToken?.value ?? 1);
          let cmpOp: '=' | '==' | '!=' = '==';
          const nextOp = this.peek();
          if (nextOp && nextOp.type === 'OP') {
            cmpOp = this.consume()!.value as any;
          }
          const valToken = this.consume();
          const value = Number(valToken?.value ?? 0);
          return { kind: 'moduloCompare', field, mod, op: cmpOp, value };
        }
      }

      // Check "not in" (RFC §7.1)
      if (next && next.type === 'WORD' && next.value.toLowerCase() === 'not') {
        const afterNot = this.tokens[this.pos + 1];
        if (afterNot && afterNot.type === 'WORD' && afterNot.value.toLowerCase() === 'in') {
          this.consume(); // 'not'
          this.consume(); // 'in'
          const target = this.consume();
          let values: string[] = [];
          if (target && target.type === 'LIST') {
            values = target.value.split(',').map(s => s.trim().replace(/^['"]|['"]$/g, ''));
          } else if (target) {
            values = [target.value];
          }
          return { kind: 'notInSet', field, values };
        }
      }

      // Check regex literal /pattern/
      if (next && next.type === 'REGEX') {
        this.consume();
        return { kind: 'regexMatch', field, pattern: createSafeRegExp(next.value) };
      }

      return { kind: 'truthy', field };
    }

    this.consume();
    return { kind: 'truthy', field: token.value };
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token | undefined {
    return this.tokens[this.pos++];
  }

  private matchOp(op: string): boolean {
    const token = this.peek();
    if (token && token.type === 'OP' && token.value.toLowerCase() === op.toLowerCase()) {
      this.consume();
      return true;
    }
    return false;
  }
}
