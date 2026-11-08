import { MarkdownInput } from '../entity/MarkdownInput.js';
import { ParsedBlock } from '../entity/MarkdownBlockType.js';
import { resolveVariablePath } from '../entity/MarkdownVariable.js';
import { MarkdownRuleExprParser } from '../parser/MarkdownRuleExprParser.js';
import { evaluateRuleExpr } from '../entity/MarkdownRuleExpr.js';
import { TemplateInterpolator } from '../utility/TemplateInterpolator.js';

export interface FormValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_REGEX = /^\+?[\d\s\-().]{7,20}$/;

export class MarkdownValidationEngine {
  /**
   * Evaluates a single raw standalone rule string (from `/// field: expr -> "msg"`)
   * against `state` for `fieldKey`. Returns the error message if failing, or null.
   */
  private static evaluateStandaloneRule(
    rawRule: string,
    state: Record<string, unknown>,
    fieldKey: string,
    label?: string
  ): string | null {
    const trimmed = rawRule.trim();
    if (!trimmed) return null;

    const value = resolveVariablePath(state, fieldKey) ?? state[fieldKey];
    const isEmpty =
      value === undefined ||
      value === null ||
      value === '' ||
      (Array.isArray(value) && value.length === 0);

    // Check if rule is `required` or `required -> "message"` or `required: "message"`
    if (/^required\b/i.test(trimmed)) {
      if (isEmpty) {
        const arrowIdx = trimmed.indexOf('->');
        const colonIdx = trimmed.indexOf(':');
        if (arrowIdx !== -1) {
          return trimmed.slice(arrowIdx + 2).trim().replace(/^['"]|['"]$/g, '') || `${label || fieldKey} is required.`;
        }
        if (colonIdx !== -1) {
          return trimmed.slice(colonIdx + 1).trim().replace(/^['"]|['"]$/g, '') || `${label || fieldKey} is required.`;
        }
        return `${label || fieldKey} is required.`;
      }
      return null;
    }

    const arrowIdx = trimmed.indexOf('->');
    const exprStr = arrowIdx !== -1 ? trimmed.slice(0, arrowIdx).trim() : trimmed;
    const message = arrowIdx !== -1
      ? trimmed.slice(arrowIdx + 2).trim().replace(/^['"]|['"]$/g, '')
      : 'Validation failed.';

    try {
      const expr = MarkdownRuleExprParser.parse(exprStr);
      const fails = evaluateRuleExpr(expr, state, fieldKey);
      if (fails) {
        return message;
      }
    } catch {
      // Ignore unparseable rule
    }

    return null;
  }

  /**
   * Validates a single input against its `required` constraint, cascading `rules`,
   * standalone `///` document rules, and automatic `email`/`phone` type format validation.
   * Evaluates rules in sequential declaration order: first failing rule wins.
   * Returns the error message of the first failing constraint, or null if valid.
   */
  static validateInput(
    input: MarkdownInput,
    state: Record<string, unknown>,
    documentRules?: Record<string, string[]>
  ): string | null {
    const key = input.group || input.id;
    const value = resolveVariablePath(state, key) ?? state[key];

    const isEmpty =
      value === undefined ||
      value === null ||
      value === '' ||
      (Array.isArray(value) && value.length === 0) ||
      (typeof value === 'boolean' && (input.typeOf === 'checkbox' || input.typeOf === 'toggle') && !value);

    // 1. Check required constraint
    if (input.required) {
      if (isEmpty) {
        if (typeof input.required === 'string') {
          return input.required;
        }
        return `${input.label || input.id} is required.`;
      }
    }

    // 2. Evaluate cascading validation rules on the input block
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

    // 3. Evaluate standalone `///` document rules for this input
    const allDocRules = documentRules ?? (state.__rules__ as Record<string, string[]> | undefined);
    if (allDocRules) {
      const rulesForField = [
        ...(allDocRules[input.id] || []),
        ...(input.group && input.group !== input.id ? (allDocRules[input.group] || []) : [])
      ];
      for (const rawRule of rulesForField) {
        const err = this.evaluateStandaloneRule(rawRule, state, key, input.label);
        if (err) return err;
      }
    }

    // 4. Automatic email and phone type validation for non-empty values
    if (!isEmpty && typeof value === 'string' && value.trim() !== '') {
      const strVal = value.trim();
      const isEmail = input.typeOf === 'email' || input.attributes?.type === 'email';
      const isPhone = input.typeOf === 'phone' || input.typeOf === 'tel' || input.attributes?.type === 'phone' || input.attributes?.type === 'tel';

      if (isEmail && !EMAIL_REGEX.test(strVal)) {
        return 'Please enter a valid email address';
      }
      if (isPhone && !PHONE_REGEX.test(strVal)) {
        return 'Please enter a valid phone number';
      }
    }

    return null;
  }

  /**
   * Collects all MarkdownInput definitions recursively from a ParsedBlock tree.
   */
  static collectInputs(blocks: ParsedBlock[]): MarkdownInput[] {
    const inputs: MarkdownInput[] = [];
    const walk = (b: ParsedBlock) => {
      if (b.kind === 'input' && b.input) {
        inputs.push(b.input);
      }
      if (b.children) b.children.forEach(walk);
      if (b.elseChildren) b.elseChildren.forEach(walk);
      if (b.defaultChildren) b.defaultChildren.forEach(walk);
      if (b.switchCases) {
        for (const sc of b.switchCases) {
          if (sc.children) sc.children.forEach(walk);
        }
      }
    };
    blocks.forEach(walk);
    return inputs;
  }

  /**
   * Collects only active/visible MarkdownInput definitions from a ParsedBlock tree
   * according to RFC §7.2 (skipping inactive `:::` if/unless and `|||` branches).
   */
  static collectActiveInputs(blocks: ParsedBlock[], state: Record<string, unknown>): MarkdownInput[] {
    const inputs: MarkdownInput[] = [];
    const evalCondition = (rawCond: string): boolean => {
      try {
        const condStr = TemplateInterpolator.interpolate(rawCond, state);
        const expr = MarkdownRuleExprParser.parse(condStr);
        return evaluateRuleExpr(expr, state);
      } catch {
        return true;
      }
    };

    const walk = (b: ParsedBlock) => {
      if (b.kind === 'input' && b.input) {
        inputs.push(b.input);
        return;
      }

      if (b.kind === 'group') {
        const groupCond = b.group?.condition || b.condition || (b.attributes as any)?.condition || b.group?.attributes?.if || b.attributes?.if;
        const unlessCond = b.group?.attributes?.unless || b.attributes?.unless;
        if (groupCond && !evalCondition(String(groupCond))) {
          return;
        }
        if (unlessCond && !String(groupCond || '').startsWith('!(') && evalCondition(String(unlessCond))) {
          return;
        }
        if (b.children) b.children.forEach(walk);
        return;
      }

      if (b.kind === 'conditional') {
        const isSwitch = b.isSwitch || Boolean(b.switchCases && b.switchCases.length > 0);
        if (isSwitch) {
          const switchVar = b.switchVariable || b.attributes?.switchVariable || b.attributes?.condition || b.condition || '';
          const rawVal = resolveVariablePath(state, switchVar) ?? state[switchVar];
          const curVal = rawVal !== undefined && rawVal !== null
            ? String(rawVal).trim().toLowerCase()
            : (b.switchCases?.[0]?.value?.trim().toLowerCase() ?? '');
          const matchedCase = b.switchCases?.find(c => c.value.trim().toLowerCase() === curVal);
          if (matchedCase) {
            if (matchedCase.children) matchedCase.children.forEach(walk);
          } else if (b.defaultChildren) {
            b.defaultChildren.forEach(walk);
          }
          return;
        }

        const rawCondStr = b.attributes?.condition || b.condition || '';
        const isVisible = rawCondStr ? evalCondition(String(rawCondStr)) : true;
        if (isVisible) {
          if (b.children) b.children.forEach(walk);
        } else if (b.elseChildren) {
          b.elseChildren.forEach(walk);
        }
        return;
      }

      if (b.children) b.children.forEach(walk);
      if (b.elseChildren) b.elseChildren.forEach(walk);
      if (b.defaultChildren) b.defaultChildren.forEach(walk);
    };

    blocks.forEach(walk);
    return inputs;
  }

  /**
   * Validates all active inputs (from ParsedBlock[] or MarkdownInput[]) and standalone `///` document rules.
   */
  static validateAll(
    blocksOrInputs: ParsedBlock[] | MarkdownInput[],
    values: Record<string, unknown>,
    documentRules?: Record<string, string[]>,
    scopedFields?: string[]
  ): FormValidationResult {
    const isBlockList = blocksOrInputs.length > 0 && 'kind' in blocksOrInputs[0];
    const inputs = isBlockList
      ? this.collectActiveInputs(blocksOrInputs as ParsedBlock[], values)
      : (blocksOrInputs as MarkdownInput[]);
    let inactiveFieldSet: Set<string> | undefined;
    if (isBlockList) {
      const allInputs = this.collectInputs(blocksOrInputs as ParsedBlock[]);
      const activeIds = new Set(inputs.flatMap(inp => [inp.id, ...(inp.group ? [inp.group] : [])]));
      inactiveFieldSet = new Set(
        allInputs
          .flatMap(inp => [inp.id, ...(inp.group ? [inp.group] : [])])
          .filter(id => !activeIds.has(id))
      );
    }
    return this.validateForm(inputs, values, scopedFields, documentRules, inactiveFieldSet);
  }

  /**
   * Validates a collection of inputs and standalone `///` document rules against current document state.
   * If `scopedFields` is provided, only inputs/fields matching the specified IDs or groups are validated.
   */
  static validateForm(
    inputs: MarkdownInput[],
    state: Record<string, unknown>,
    scopedFields?: string[],
    documentRules?: Record<string, string[]>,
    inactiveFieldSet?: Set<string>
  ): FormValidationResult {
    const errors: Record<string, string> = {};
    const hasScope = scopedFields && scopedFields.length > 0;
    const normalizedScope = hasScope ? scopedFields.map(s => s.trim()) : undefined;
    const allDocRules = documentRules ?? (state.__rules__ as Record<string, string[]> | undefined);

    for (const input of inputs) {
      // Check if input is within scope if scoping is active
      if (normalizedScope) {
        const matchesId = normalizedScope.includes(input.id);
        const matchesGroup = input.group ? normalizedScope.includes(input.group) : false;
        if (!matchesId && !matchesGroup) {
          continue;
        }
      }

      const errorMsg = this.validateInput(input, state, allDocRules);
      if (errorMsg) {
        errors[input.id] = errorMsg;
        if (input.group && !errors[input.group]) {
          errors[input.group] = errorMsg;
        }
      }
    }

    // Evaluate any standalone `///` rules for fields not already failing (or not bound to an inactive MarkdownInput block)
    if (allDocRules) {
      for (const [field, ruleList] of Object.entries(allDocRules)) {
        if (normalizedScope && !normalizedScope.includes(field)) {
          continue;
        }
        if (inactiveFieldSet && inactiveFieldSet.has(field)) {
          continue;
        }
        if (errors[field]) continue;
        for (const rawRule of ruleList) {
          const err = this.evaluateStandaloneRule(rawRule, state, field);
          if (err) {
            errors[field] = err;
            break;
          }
        }
      }
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors
    };
  }
}
