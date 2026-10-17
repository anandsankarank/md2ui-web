import { MarkdownInput } from '../entity/MarkdownInput.js';
import { resolveVariablePath } from '../entity/MarkdownVariable.js';
import { MarkdownRuleExprParser } from '../parser/MarkdownRuleExprParser.js';
import { evaluateRuleExpr } from '../entity/MarkdownRuleExpr.js';

export interface FormValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export class MarkdownValidationEngine {
  /**
   * Validates a single input against its `required` constraint and all cascading `rules`.
   * Evaluates rules in sequential declaration order: first failing rule wins.
   * Returns the error message of the first failing constraint, or null if valid.
   */
  static validateInput(
    input: MarkdownInput,
    state: Record<string, unknown>
  ): string | null {
    const key = input.group || input.id;
    const value = resolveVariablePath(state, key) ?? state[key];

    // 1. Check required constraint
    if (input.required) {
      const isEmpty =
        value === undefined ||
        value === null ||
        value === '' ||
        (Array.isArray(value) && value.length === 0) ||
        (typeof value === 'boolean' && (input.typeOf === 'checkbox' || input.typeOf === 'toggle') && !value);

      if (isEmpty) {
        if (typeof input.required === 'string') {
          return input.required;
        }
        return `${input.label || input.id} is required.`;
      }
    }

    // 2. Evaluate cascading validation rules
    if (input.rules && input.rules.length > 0) {
      for (const rule of input.rules) {
        try {
          const expr = MarkdownRuleExprParser.parse(rule.expr);
          // In MarkdownUI validation, if the expression evaluates to true, the rule FAILS
          const fails = evaluateRuleExpr(expr, state, key);
          if (fails) {
            return rule.message;
          }
        } catch {
          // If expression cannot be parsed, treat as non-failing
        }
      }
    }

    return null;
  }

  /**
   * Validates a collection of inputs against current document state.
   * If `scopedFields` is provided, only inputs matching the specified IDs or groups are validated.
   */
  static validateForm(
    inputs: MarkdownInput[],
    state: Record<string, unknown>,
    scopedFields?: string[]
  ): FormValidationResult {
    const errors: Record<string, string> = {};
    const hasScope = scopedFields && scopedFields.length > 0;
    const normalizedScope = hasScope ? scopedFields.map(s => s.trim()) : undefined;

    for (const input of inputs) {
      // Check if input is within scope if scoping is active
      if (normalizedScope) {
        const matchesId = normalizedScope.includes(input.id);
        const matchesGroup = input.group ? normalizedScope.includes(input.group) : false;
        if (!matchesId && !matchesGroup) {
          continue;
        }
      }

      const errorMsg = this.validateInput(input, state);
      if (errorMsg) {
        errors[input.id] = errorMsg;
        if (input.group && !errors[input.group]) {
          errors[input.group] = errorMsg;
        }
      }
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors
    };
  }
}
