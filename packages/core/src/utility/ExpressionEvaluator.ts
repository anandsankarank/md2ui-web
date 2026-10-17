import { resolveVariablePath } from '../entity/MarkdownVariable.js';

export interface EvaluatorContext {
  state: Record<string, unknown>;
}

export class ExpressionEvaluator {
  /**
   * Safely evaluates mathematical, logical, and computed MDUI expressions.
   * e.g.:
   *   "headphonePrice * headphoneQty + cablePrice * cableQty + walletPrice * walletQty"
   *   "subtotal * 8.25%"
   *   "case(shippingOption, shipExpress: 15.00, shipSameDay: 25.00, 0.00)"
   *   "totalTasks > 0 ? round((completedTasks * 100) / totalTasks) : 0"
   */
  static evaluate(expr: string, state: Record<string, unknown>): unknown {
    if (!expr || typeof expr !== 'string') return expr;
    const trimmed = expr.trim();
    if (!trimmed) return '';

    if (trimmed in state) {
      return state[trimmed];
    }

    try {
      const tokens = this.tokenize(trimmed);
      if (tokens.length === 0) return '';
      const parser = new ExprParser(tokens, state);
      return parser.parse();
    } catch {
      // Fallback: check direct variable or literal
      const direct = resolveVariablePath(state, trimmed);
      if (direct !== undefined) return direct;
      if (!isNaN(Number(trimmed)) && trimmed !== '') return Number(trimmed);
      if (trimmed === 'true') return true;
      if (trimmed === 'false') return false;
      return trimmed.replace(/^['"]|['"]$/g, '');
    }
  }

  private static tokenize(input: string): string[] {
    const tokens: string[] = [];
    let i = 0;
    const len = input.length;

    while (i < len) {
      const ch = input[i];

      // Whitespace
      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      // Strings (single or double quoted)
      if (ch === '"' || ch === "'") {
        const quote = ch;
        let str = '';
        i++;
        while (i < len && input[i] !== quote) {
          if (input[i] === '\\' && i + 1 < len) {
            i++;
            str += input[i];
          } else {
            str += input[i];
          }
          i++;
        }
        i++; // skip closing quote
        tokens.push(quote + str + quote);
        continue;
      }

      // Multi-char operators: ==, !=, <=, >=, ||, &&
      const two = input.slice(i, i + 2);
      if (['==', '!=', '<=', '>=', '||', '&&'].includes(two)) {
        tokens.push(two);
        i += 2;
        continue;
      }

      // Single-char operators and punctuation
      if (['+', '-', '*', '/', '%', '?', ':', '(', ')', ',', '<', '>', '!'].includes(ch)) {
        tokens.push(ch);
        i++;
        continue;
      }

      // Numbers (with optional decimal and trailing %)
      if (/\d/.test(ch) || (ch === '.' && i + 1 < len && /\d/.test(input[i + 1]))) {
        let numStr = '';
        while (i < len && (/[\d.]/.test(input[i]) || input[i] === '%')) {
          numStr += input[i];
          if (input[i] === '%') {
            i++;
            break;
          }
          i++;
        }
        tokens.push(numStr);
        continue;
      }

      // Identifiers / variable names / keywords
      if (/[a-zA-Z_$]/.test(ch)) {
        let ident = '';
        while (i < len && (/[a-zA-Z0-9_$.]/.test(input[i]) || (input[i] === '-' && (ident === 'loop' || ident.startsWith('loop-'))))) {
          ident += input[i];
          i++;
        }
        tokens.push(ident);
        continue;
      }

      // Unknown character, skip
      i++;
    }

    return tokens;
  }
}

class ExprParser {
  private pos = 0;

  constructor(
    private tokens: string[],
    private state: Record<string, unknown>
  ) {}

  parse(): unknown {
    const val = this.parseTernary();
    return val;
  }

  private peek(): string | undefined {
    return this.tokens[this.pos];
  }

  private consume(expected?: string): string {
    const cur = this.tokens[this.pos];
    if (expected !== undefined && cur !== expected) {
      throw new Error(`Expected '${expected}', got '${cur}'`);
    }
    this.pos++;
    return cur;
  }

  private parseTernary(): unknown {
    let cond = this.parseLogicalOr();

    if (this.peek() === '?') {
      this.consume('?');
      const trueBranch = this.parseTernary();
      this.consume(':');
      const falseBranch = this.parseTernary();
      return Boolean(cond) ? trueBranch : falseBranch;
    }

    return cond;
  }

  private parseLogicalOr(): unknown {
    let left = this.parseLogicalAnd();

    while (this.peek() === '||' || this.peek()?.toLowerCase() === 'or') {
      this.consume();
      const right = this.parseLogicalAnd();
      left = Boolean(left) || Boolean(right);
    }

    return left;
  }

  private parseLogicalAnd(): unknown {
    let left = this.parseEquality();

    while (this.peek() === '&&' || this.peek()?.toLowerCase() === 'and') {
      this.consume();
      const right = this.parseEquality();
      left = Boolean(left) && Boolean(right);
    }

    return left;
  }

  private parseEquality(): unknown {
    let left = this.parseRelational();

    while (this.peek() === '==' || this.peek() === '!=') {
      const op = this.consume();
      const right = this.parseRelational();
      if (op === '==') left = (left == right);
      else left = (left != right);
    }

    return left;
  }

  private parseRelational(): unknown {
    let left = this.parseAdditive();

    while (['<', '<=', '>', '>='].includes(this.peek() || '')) {
      const op = this.consume();
      const right = this.parseAdditive();
      const numL = Number(left);
      const numR = Number(right);
      if (!isNaN(numL) && !isNaN(numR)) {
        if (op === '<') left = numL < numR;
        else if (op === '<=') left = numL <= numR;
        else if (op === '>') left = numL > numR;
        else if (op === '>=') left = numL >= numR;
      } else {
        if (op === '<') left = String(left) < String(right);
        else if (op === '<=') left = String(left) <= String(right);
        else if (op === '>') left = String(left) > String(right);
        else if (op === '>=') left = String(left) >= String(right);
      }
    }

    return left;
  }

  private parseAdditive(): unknown {
    let left = this.parseMultiplicative();

    while (this.peek() === '+' || this.peek() === '-') {
      const op = this.consume();
      const right = this.parseMultiplicative();

      const numL = Number(left);
      const numR = Number(right);

      if (op === '+') {
        if (typeof left === 'string' || typeof right === 'string') {
          // If both can be numbers, prefer numeric addition if originally numeric
          if (!isNaN(numL) && !isNaN(numR) && left !== '' && right !== '') {
            left = numL + numR;
          } else {
            left = String(left) + String(right);
          }
        } else {
          left = (isNaN(numL) ? 0 : numL) + (isNaN(numR) ? 0 : numR);
        }
      } else {
        left = (isNaN(numL) ? 0 : numL) - (isNaN(numR) ? 0 : numR);
      }
    }

    return left;
  }

  private parseMultiplicative(): unknown {
    let left = this.parseUnary();

    while (this.peek() === '*' || this.peek() === '/' || this.peek() === '%') {
      const op = this.consume();
      const right = this.parseUnary();

      const numL = Number(left);
      const numR = Number(right);

      if (op === '*') {
        left = (isNaN(numL) ? 0 : numL) * (isNaN(numR) ? 0 : numR);
      } else if (op === '/') {
        left = numR !== 0 ? (isNaN(numL) ? 0 : numL) / numR : 0;
      } else if (op === '%') {
        left = numR !== 0 ? (isNaN(numL) ? 0 : numL) % numR : 0;
      }
    }

    return left;
  }

  private parseUnary(): unknown {
    const cur = this.peek();
    if (cur === '!') {
      this.consume('!');
      return !this.parseUnary();
    }
    if (cur === '-') {
      this.consume('-');
      const val = this.parseUnary();
      return -Number(val);
    }
    if (cur === '+') {
      this.consume('+');
      return Number(this.parseUnary());
    }

    return this.parsePrimary();
  }

  private parsePrimary(): unknown {
    const token = this.peek();
    if (!token) return undefined;

    // Parentheses
    if (token === '(') {
      this.consume('(');
      const val = this.parseTernary();
      this.consume(')');
      return val;
    }

    // Numbers & Percentages
    if (/^\d+(\.\d+)?%?$/.test(token)) {
      this.consume();
      if (token.endsWith('%')) {
        return parseFloat(token.slice(0, -1)) / 100;
      }
      return parseFloat(token);
    }

    // Quoted strings
    if ((token.startsWith('"') && token.endsWith('"')) || (token.startsWith("'") && token.endsWith("'"))) {
      this.consume();
      return token.slice(1, -1);
    }

    // Booleans
    if (token === 'true') {
      this.consume();
      return true;
    }
    if (token === 'false') {
      this.consume();
      return false;
    }
    if (token === 'null') {
      this.consume();
      return null;
    }

    // Functions or Identifier
    this.consume();

    // Check if function call
    if (this.peek() === '(') {
      return this.parseFunctionCall(token);
    }

    // Variable / property lookup
    return this.resolveIdentifier(token);
  }

  private parseFunctionCall(fnName: string): unknown {
    this.consume('(');
    const lower = fnName.toLowerCase();

    // Special handler for case(target, branch1, branch2, ..., default)
    if (lower === 'case') {
      return this.parseCaseFunction();
    }

    const args: unknown[] = [];
    if (this.peek() !== ')') {
      args.push(this.parseTernary());
      while (this.peek() === ',') {
        this.consume(',');
        args.push(this.parseTernary());
      }
    }
    this.consume(')');

    switch (lower) {
      case 'round':
        return Math.round(Number(args[0]));
      case 'floor':
        return Math.floor(Number(args[0]));
      case 'ceil':
        return Math.ceil(Number(args[0]));
      case 'abs':
        return Math.abs(Number(args[0]));
      case 'min':
        return Math.min(...args.map(a => Number(a)));
      case 'max':
        return Math.max(...args.map(a => Number(a)));
      default:
        return args[0];
    }
  }

  /**
   * Handles: case(shippingOption, shipExpress: 15.00, shipSameDay: 25.00, 0.00)
   * and string returns: case(shippingOption, shipExpress: 'Express...', 'Standard Ground')
   */
  private parseCaseFunction(): unknown {
    // 1. First argument: selector
    const targetVal = this.parseTernary();
    const targetStr = String(targetVal ?? '').toLowerCase().trim();

    let matchedVal: unknown = undefined;
    let fallbackVal: unknown = undefined;
    let foundMatch = false;

    while (this.peek() === ',') {
      this.consume(',');

      // Lookahead to see if this branch has a colon: key: value
      const keyToken = this.parseTernary();

      if (this.peek() === ':') {
        this.consume(':');
        const branchVal = this.parseTernary();
        const branchKeyStr = String(keyToken ?? '').toLowerCase().trim();

        if (!foundMatch && (branchKeyStr === targetStr || (targetStr === '' && branchKeyStr === 'default'))) {
          matchedVal = branchVal;
          foundMatch = true;
        }
      } else {
        // No colon: this is the default / fallback value
        fallbackVal = keyToken;
      }
    }

    this.consume(')');

    if (foundMatch) return matchedVal;
    return fallbackVal;
  }

  private resolveIdentifier(name: string): unknown {
    // Check array aggregate helpers: tasks.count, tasks.length, tasks.completedCount, tasks.pendingCount
    if (name.includes('.')) {
      const parts = name.split('.');
      const prop = parts[parts.length - 1];
      const rootPath = parts.slice(0, -1).join('.');
      const target = resolveVariablePath(this.state, rootPath) ?? this.state[rootPath];

      if (Array.isArray(target)) {
        if (prop === 'count' || prop === 'length') {
          return target.length;
        }
        if (prop === 'completedCount') {
          return target.filter(item => item && (item as any).isCompleted).length;
        }
        if (prop === 'pendingCount') {
          return target.filter(item => item && !(item as any).isCompleted).length;
        }
      }
    }

    const val = resolveVariablePath(this.state, name);
    if (val !== undefined) return val;
    if (this.state[name] !== undefined) return this.state[name];

    // If identifier not found in state, return as string literal for branch keys like shipExpress
    return name;
  }
}
