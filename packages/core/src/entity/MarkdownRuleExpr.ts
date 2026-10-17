import { resolveVariablePath } from './MarkdownVariable.js';

export type MarkdownRuleExpr =
  | { kind: 'and'; left: MarkdownRuleExpr; right: MarkdownRuleExpr }
  | { kind: 'or'; left: MarkdownRuleExpr; right: MarkdownRuleExpr }
  | { kind: 'not'; expr: MarkdownRuleExpr }
  | { kind: 'truthy'; field: string }
  | { kind: 'empty'; field?: string }
  | { kind: 'matches'; field?: string; pattern: RegExp }
  | { kind: 'regexMismatchEmptySafe'; field?: string; pattern: RegExp }
  | { kind: 'lengthCompare'; field?: string; op: '<' | '<=' | '>' | '>=' | '==' | '!='; target: number | { field: string } }
  | { kind: 'compareFields'; lhs: string; op: '==' | '!=' | '<' | '<=' | '>' | '>='; rhs: string | number }
  | { kind: 'equals'; field: string; value: string }
  | { kind: 'notEquals'; field: string; value: string }
  | { kind: 'equalsField'; lhs: string; rhs: string }
  | { kind: 'notEqualsField'; lhs: string; rhs: string }
  | { kind: 'inSet'; field: string; values: string[] }
  | { kind: 'notInSet'; field: string; values: string[] }
  | { kind: 'regexMatch'; field: string; pattern: RegExp }
  | { kind: 'numericLT'; field: string; value: number }
  | { kind: 'numericGT'; field: string; value: number }
  | { kind: 'numericLTE'; field: string; value: number }
  | { kind: 'numericGTE'; field: string; value: number }
  | { kind: 'countEQ'; field: string; count: number }
  | { kind: 'countCompare'; field: string; op: '=' | '==' | '!=' | '<' | '<=' | '>' | '>='; count: number }
  | { kind: 'moduloEquals'; field: string; mod: number; value: number }
  | { kind: 'moduloCompare'; field: string; mod: number; op: '=' | '==' | '!='; value: number }
  | { kind: 'booleanLiteral'; value: boolean };

export function evaluateRuleExpr(
  expr: MarkdownRuleExpr,
  state: Record<string, unknown>,
  contextField?: string
): boolean {
  switch (expr.kind) {
    case 'and':
      return evaluateRuleExpr(expr.left, state, contextField) && evaluateRuleExpr(expr.right, state, contextField);

    case 'or':
      return evaluateRuleExpr(expr.left, state, contextField) || evaluateRuleExpr(expr.right, state, contextField);

    case 'not':
      return !evaluateRuleExpr(expr.expr, state, contextField);

    case 'booleanLiteral':
      return expr.value;

    case 'empty': {
      const field = expr.field || contextField;
      if (!field) return false;
      const val = resolveVariablePath(state, field);
      return val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0);
    }

    case 'matches': {
      const field = expr.field || contextField;
      if (!field) return false;
      const val = resolveVariablePath(state, field);
      return expr.pattern.test(String(val ?? ''));
    }

    case 'regexMismatchEmptySafe': {
      const field = expr.field || contextField;
      if (!field) return false;
      const val = resolveVariablePath(state, field);
      if (val === undefined || val === null || val === '') return false;
      return !expr.pattern.test(String(val));
    }

    case 'lengthCompare': {
      const field = expr.field || contextField;
      if (!field) return false;
      const val = resolveVariablePath(state, field);
      const len = Array.isArray(val) ? val.length : String(val ?? '').length;
      let targetLen: number;
      if (typeof expr.target === 'object' && 'field' in expr.target) {
        const otherVal = resolveVariablePath(state, expr.target.field);
        targetLen = Array.isArray(otherVal) ? otherVal.length : String(otherVal ?? '').length;
      } else {
        targetLen = expr.target;
      }
      switch (expr.op) {
        case '<': return len < targetLen;
        case '<=': return len <= targetLen;
        case '>': return len > targetLen;
        case '>=': return len >= targetLen;
        case '==': return len === targetLen;
        case '!=': return len !== targetLen;
        default: return false;
      }
    }

    case 'compareFields': {
      const lhs = resolveVariablePath(state, expr.lhs);
      let rhs: unknown = expr.rhs;
      if (typeof expr.rhs === 'string' && (expr.rhs in state || resolveVariablePath(state, expr.rhs) !== undefined)) {
        rhs = resolveVariablePath(state, expr.rhs);
      }
      if (Array.isArray(lhs) || Array.isArray(rhs)) {
        if (expr.op === '==' || (expr.op as string) === '=') {
          if (Array.isArray(lhs) && Array.isArray(rhs)) {
            return lhs.some(item => (rhs as unknown[]).some(r => String(r).trim() === String(item).trim()));
          }
          if (Array.isArray(lhs)) {
            return lhs.some(item => String(item).trim() === String(rhs ?? '').trim());
          }
          if (Array.isArray(rhs)) {
            return rhs.some(item => String(item).trim() === String(lhs ?? '').trim());
          }
        }
        if (expr.op === '!=') {
          if (Array.isArray(lhs) && Array.isArray(rhs)) {
            return !lhs.some(item => (rhs as unknown[]).some(r => String(r).trim() === String(item).trim()));
          }
          if (Array.isArray(lhs)) {
            return !lhs.some(item => String(item).trim() === String(rhs ?? '').trim());
          }
          if (Array.isArray(rhs)) {
            return !rhs.some(item => String(item).trim() === String(lhs ?? '').trim());
          }
        }
      }
      switch (expr.op) {
        case '==':
        case '=' as any:
          return String(lhs ?? '') === String(rhs ?? '');
        case '!=': return String(lhs ?? '') !== String(rhs ?? '');
        case '<': return Number(lhs) < Number(rhs);
        case '<=': return Number(lhs) <= Number(rhs);
        case '>': return Number(lhs) > Number(rhs);
        case '>=': return Number(lhs) >= Number(rhs);
        default: return false;
      }
    }

    case 'truthy': {
      if (expr.field === 'true') return true;
      if (expr.field === 'false') return false;
      const field = expr.field === 'empty' && contextField ? contextField : expr.field;
      if (expr.field === 'empty') {
        const val = resolveVariablePath(state, field);
        return val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0);
      }
      const val = resolveVariablePath(state, field);
      if (val === undefined || val === null || val === false || val === '' || val === 0) return false;
      if (Array.isArray(val)) return val.length > 0;
      return true;
    }

    case 'equals': {
      const field = expr.field === 'length' && contextField ? contextField : expr.field;
      const val = resolveVariablePath(state, field);
      if (expr.field === 'length' && !isNaN(Number(expr.value))) {
        const len = Array.isArray(val) ? val.length : String(val ?? '').length;
        return len === Number(expr.value);
      }
      if (Array.isArray(val)) {
        return val.some(item => String(item).trim() === expr.value.trim());
      }
      return String(val ?? '').trim() === expr.value.trim();
    }

    case 'notEquals': {
      const field = expr.field === 'length' && contextField ? contextField : expr.field;
      const val = resolveVariablePath(state, field);
      if (expr.field === 'length' && !isNaN(Number(expr.value))) {
        const len = Array.isArray(val) ? val.length : String(val ?? '').length;
        return len !== Number(expr.value);
      }
      if (Array.isArray(val)) {
        return !val.some(item => String(item).trim() === expr.value.trim());
      }
      return String(val ?? '').trim() !== expr.value.trim();
    }

    case 'equalsField': {
      const lhs = resolveVariablePath(state, expr.lhs);
      const rhs = resolveVariablePath(state, expr.rhs);
      if (Array.isArray(lhs) || Array.isArray(rhs)) {
        if (Array.isArray(lhs) && Array.isArray(rhs)) {
          return lhs.some(item => (rhs as unknown[]).some(r => String(r).trim() === String(item).trim()));
        }
        if (Array.isArray(lhs)) {
          return lhs.some(item => String(item).trim() === String(rhs ?? '').trim());
        }
        if (Array.isArray(rhs)) {
          return rhs.some(item => String(item).trim() === String(lhs ?? '').trim());
        }
      }
      return String(lhs ?? '') === String(rhs ?? '');
    }

    case 'notEqualsField': {
      const lhs = resolveVariablePath(state, expr.lhs);
      const rhs = resolveVariablePath(state, expr.rhs);
      if (Array.isArray(lhs) || Array.isArray(rhs)) {
        if (Array.isArray(lhs) && Array.isArray(rhs)) {
          return !lhs.some(item => (rhs as unknown[]).some(r => String(r).trim() === String(item).trim()));
        }
        if (Array.isArray(lhs)) {
          return !lhs.some(item => String(item).trim() === String(rhs ?? '').trim());
        }
        if (Array.isArray(rhs)) {
          return !rhs.some(item => String(item).trim() === String(lhs ?? '').trim());
        }
      }
      return String(lhs ?? '') !== String(rhs ?? '');
    }

    case 'inSet': {
      const field = expr.field || contextField;
      if (!field) return false;
      const val = resolveVariablePath(state, field);
      if (Array.isArray(val)) {
        return val.some(item => expr.values.some(v => v.trim() === String(item).trim()));
      }
      const strVal = String(val ?? '').trim();
      return expr.values.some(v => v.trim() === strVal);
    }

    case 'notInSet': {
      const field = expr.field || contextField;
      if (!field) return false;
      const val = resolveVariablePath(state, field);
      if (Array.isArray(val)) {
        return !val.some(item => expr.values.some(v => v.trim() === String(item).trim()));
      }
      const strVal = String(val ?? '').trim();
      return !expr.values.some(v => v.trim() === strVal);
    }

    case 'regexMatch': {
      const val = resolveVariablePath(state, expr.field);
      return expr.pattern.test(String(val ?? ''));
    }

    case 'numericLT': {
      const field = expr.field === 'length' && contextField ? contextField : expr.field;
      const rawVal = resolveVariablePath(state, field);
      if (expr.field === 'length') {
        const len = Array.isArray(rawVal) ? rawVal.length : String(rawVal ?? '').length;
        return len < expr.value;
      }
      const val = Number(rawVal);
      return !isNaN(val) && val < expr.value;
    }

    case 'numericGT': {
      const field = expr.field === 'length' && contextField ? contextField : expr.field;
      const rawVal = resolveVariablePath(state, field);
      if (expr.field === 'length') {
        const len = Array.isArray(rawVal) ? rawVal.length : String(rawVal ?? '').length;
        return len > expr.value;
      }
      const val = Number(rawVal);
      return !isNaN(val) && val > expr.value;
    }

    case 'numericLTE': {
      const field = expr.field === 'length' && contextField ? contextField : expr.field;
      const rawVal = resolveVariablePath(state, field);
      if (expr.field === 'length') {
        const len = Array.isArray(rawVal) ? rawVal.length : String(rawVal ?? '').length;
        return len <= expr.value;
      }
      const val = Number(rawVal);
      return !isNaN(val) && val <= expr.value;
    }

    case 'numericGTE': {
      const field = expr.field === 'length' && contextField ? contextField : expr.field;
      const rawVal = resolveVariablePath(state, field);
      if (expr.field === 'length') {
        const len = Array.isArray(rawVal) ? rawVal.length : String(rawVal ?? '').length;
        return len >= expr.value;
      }
      const val = Number(rawVal);
      return !isNaN(val) && val >= expr.value;
    }

    case 'countEQ': {
      const val = resolveVariablePath(state, expr.field);
      if (Array.isArray(val)) return val.length === expr.count;
      if (typeof val === 'string') return val.length === expr.count;
      return false;
    }

    case 'moduloEquals': {
      const val = Number(resolveVariablePath(state, expr.field));
      return !isNaN(val) && (val % expr.mod) === expr.value;
    }

    case 'countCompare': {
      const field = expr.field === 'length' && contextField ? contextField : expr.field;
      const val = resolveVariablePath(state, field);
      const len = Array.isArray(val) ? val.length : (typeof val === 'string' ? val.length : 0);
      switch (expr.op) {
        case '=':
        case '==': return len === expr.count;
        case '!=': return len !== expr.count;
        case '<': return len < expr.count;
        case '<=': return len <= expr.count;
        case '>': return len > expr.count;
        case '>=': return len >= expr.count;
        default: return false;
      }
    }

    case 'moduloCompare': {
      const val = Number(resolveVariablePath(state, expr.field));
      if (isNaN(val)) return false;
      const rem = val % expr.mod;
      if (expr.op === '!=') return rem !== expr.value;
      return rem === expr.value;
    }
  }
}
