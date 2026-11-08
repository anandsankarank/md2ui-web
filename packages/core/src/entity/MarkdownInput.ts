import { nextDeterministicId } from '../utility/DeterministicId.js';

export type MarkdownInputType =
  | 'text'
  | 'email'
  | 'password'
  | 'number'
  | 'phone'
  | 'date'
  | 'toggle'
  | 'slider'
  | 'textarea'
  | 'datepicker'
  | 'selections'
  | 'singleSelection'
  | 'segmented'
  | 'progress'
  | 'searchablePicker'
  | string;

export interface MarkdownValidationRule {
  expr: string;
  message: string;
}

export interface MarkdownInput {
  id: string;
  typeOf: MarkdownInputType;
  label: string;
  placeholder?: string;
  defaultValue?: unknown;
  min?: number | string;
  max?: number | string;
  step?: number;
  lines?: number;
  group?: string;
  options?: string[];
  style?: string;
  secure?: boolean;
  required?: boolean | string;
  rules: MarkdownValidationRule[];
  disabled?: boolean;
  disabledExpr?: string;
  notes?: string;
  notesPanelId?: string;
  attributes: Record<string, string>;
}

export class MarkdownInputParser {
  static canonicalTypeOf(name: string): MarkdownInputType {
    const lower = name.toLowerCase();
    switch (lower) {
      case 'string':
        return 'text';
      case 'bool':
      case 'boolean':
      case 'switch':
        return 'toggle';
      case 'multiline':
        return 'textarea';
      case 'date-picker':
        return 'datepicker';
      case 'multi-selection':
      case 'multiselect':
        return 'selections';
      case 'single-selection':
      case 'select':
      case 'radio':
        return 'singleSelection';
      case 'range':
        return 'slider';
      case 'meter':
      case 'progressbar':
        return 'progress';
      case 'searchable-picker':
        return 'searchablePicker';
      default:
        return name as MarkdownInputType;
    }
  }

  /**
   * Infers widget typeOf from type attribute according to SYNTAX.md §Type Inference.
   */
  static inferTypeOf(type: string): MarkdownInputType {
    const t = (type || '').toLowerCase().trim();
    switch (t) {
      case 'string':
      case 'text':
      case 'email':
      case 'phone':
      case 'tel':
      case 'number':
      case 'decimal':
        return 'text';
      case 'multiline':
        return 'textarea';
      case 'date':
      case 'date-picker':
      case 'datepicker':
        return 'datepicker';
      case 'boolean':
      case 'bool':
      case 'toggle':
      case 'switch':
        return 'toggle';
      case 'slider':
      case 'range':
        return 'slider';
      case 'segmented':
        return 'segmented';
      case 'progress':
      case 'meter':
      case 'progressbar':
        return 'progress';
      case 'selections':
      case 'multiselect':
      case 'multi-selection':
        return 'selections';
      case 'singleselection':
      case 'single-selection':
      case 'select':
      case 'radio':
        return 'singleSelection';
      case 'searchablepicker':
      case 'searchable-picker':
        return 'searchablePicker';
      default:
        return t || 'text';
    }
  }

  /**
   * Parses a single-line input declaration:
   * e.g. ??? text "Full Name" placeholder="Jane Doe" required
   * e.g. ??? userEmail: email "Work Email"
   * e.g. ??? id=custom_pass password "Security PIN" secure
   * e.g. ??? number "Quantity" min=1 max=99 default=1
   * e.g. ??? toggle "Enable Notifications" default=true
   * e.g. ??? segmented "Billing" options=["Monthly", "Annually"] default="Monthly"
   * e.g. ??? licenseNumber "Enter License Number" disabled:!hasLicense
   */
  static parseSingleLine(line: string): MarkdownInput | null {
    const trimmed = line.trim();
    if (!trimmed.startsWith('???')) return null;

    let rest = trimmed.slice(3).trim();
    if (!rest || rest === '') return null;

    // Check for explicit ID patterns
    let explicitId: string | undefined;

    // Pattern: id=customId
    const idKeyMatch = rest.match(/^id=([a-zA-Z0-9_\-.[\]{}]+)\s+/);
    if (idKeyMatch) {
      explicitId = idKeyMatch[1];
      rest = rest.slice(idKeyMatch[0].length).trim();
    } else {
      // Pattern: id: type "Label"
      const colonIdMatch = rest.match(/^([a-zA-Z0-9_\-.[\]{}]+):\s+/);
      if (colonIdMatch) {
        explicitId = colonIdMatch[1];
        rest = rest.slice(colonIdMatch[0].length).trim();
      }
    }

    // Extract typeOf (first word if matching known type or keyword)
    const knownTypes = [
      'text', 'email', 'password', 'number', 'phone', 'date',
      'toggle', 'slider', 'textarea', 'datepicker', 'date-picker',
      'selections', 'multi-selection', 'singleSelection', 'single-selection',
      'segmented', 'progress', 'searchablePicker', 'searchable-picker'
    ];

    let typeOf: MarkdownInputType = 'text';
    const firstWordMatch = rest.match(/^([a-zA-Z0-9_\-.[\]{}]+)\s+/);
    if (firstWordMatch) {
      const candidate = firstWordMatch[1];
      if (knownTypes.includes(candidate)) {
        typeOf = MarkdownInputParser.canonicalTypeOf(candidate);
        rest = rest.slice(firstWordMatch[0].length).trim();
      } else if (!explicitId) {
        // First positional token is ID if not a known type keyword
        explicitId = candidate;
        rest = rest.slice(firstWordMatch[0].length).trim();
        // Check if next word is known type keyword (e.g. ??? customField text "Label")
        const nextWordMatch = rest.match(/^([a-zA-Z0-9_\-]+)\s+/);
        if (nextWordMatch && knownTypes.includes(nextWordMatch[1])) {
          typeOf = MarkdownInputParser.canonicalTypeOf(nextWordMatch[1]);
          rest = rest.slice(nextWordMatch[0].length).trim();
        }
      }
    }

    // Extract Label (quoted string "..." or '...')
    let label = '';
    const labelMatch = rest.match(/^(?:"([^"]*)"|'([^']*)')/);
    if (labelMatch) {
      label = labelMatch[1] ?? labelMatch[2] ?? '';
      rest = rest.slice(labelMatch[0].length).trim();
    }

    // If type wasn't before label, maybe it's right after label?
    if (rest.length > 0) {
      const afterTypeMatch = rest.match(/^([a-zA-Z0-9_\-]+)(?:\s+|$)/);
      if (afterTypeMatch && knownTypes.includes(afterTypeMatch[1])) {
        typeOf = afterTypeMatch[1];
        rest = rest.slice(afterTypeMatch[0].length).trim();
      }
    }

    // Resolve ID if not explicit
    let id = explicitId;
    if (!id) {
      if (label) {
        id = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      } else {
        id = nextDeterministicId('input');
      }
    }

    // Parse remaining attributes and flags
    const attributes: Record<string, string> = {};
    const rules: MarkdownValidationRule[] = [];
    let required: boolean | string | undefined;
    let secure = typeOf === 'password';
    let disabled = false;
    let disabledExpr: string | undefined;
    let placeholder: string | undefined;
    let defaultValue: unknown = undefined;
    let min: number | string | undefined;
    let max: number | string | undefined;
    let step: number | undefined;
    let lines: number | undefined;
    let group: string | undefined;
    let options: string[] | undefined;
    let style: string | undefined;
    let notesPanelId: string | undefined;

    // Tokenize rest
    const tokens = this.parseAttributeTokens(rest);
    for (const token of tokens) {
      if (token.key === 'secure') {
        secure = true;
      } else if (token.key === 'required') {
        required = token.value !== undefined ? (token.value ? token.value.replace(/^['"]|['"]$/g, '') : true) : true;
      } else if (token.key === 'disabled') {
        if (token.value) {
          disabledExpr = token.value;
        } else {
          disabled = true;
        }
      } else if (token.key.startsWith('disabled:')) {
        disabledExpr = token.key.slice(9) + (token.value ? `=${token.value}` : '');
      } else if (token.key === 'placeholder') {
        placeholder = token.value;
      } else if (token.key === 'default' || token.key === 'defaultValue') {
        let val = token.value;
        if (typeof val === 'string') {
          val = val.replace(/^['"]|['"]$/g, '');
        }
        defaultValue = val === 'true' ? true : val === 'false' ? false : !isNaN(Number(val)) && val !== '' ? Number(val) : val;
      } else if (token.key === 'min') {
        min = !isNaN(Number(token.value)) ? Number(token.value) : token.value;
      } else if (token.key === 'max') {
        max = !isNaN(Number(token.value)) ? Number(token.value) : token.value;
      } else if (token.key === 'step') {
        step = Number(token.value);
      } else if (token.key === 'lines') {
        lines = Number(token.value);
      } else if (token.key === 'group') {
        group = token.value;
      } else if (token.key === 'style') {
        style = token.value;
      } else if (token.key === 'notes' && token.value?.startsWith('>>>')) {
        notesPanelId = token.value.slice(3).trim();
      } else if (token.key === 'options') {
        if (token.value) {
          try {
            options = JSON.parse(token.value.replace(/'/g, '"'));
          } catch {
            options = token.value.replace(/^\[|\]$/g, '').split(',').map(s => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
          }
        }
      } else if (token.key === 'rule') {
        if (token.value) {
          const ruleParts = token.value.split('->').map(s => s.trim());
          rules.push({ expr: ruleParts[0], message: ruleParts[1]?.replace(/^['"]|['"]$/g, '') || 'Validation failed' });
        }
      } else {
        attributes[token.key] = token.value ?? 'true';
      }
    }

    return {
      id,
      typeOf,
      label: label || id,
      placeholder,
      defaultValue,
      min,
      max,
      step,
      lines,
      group,
      options,
      style,
      secure,
      required,
      rules,
      disabled,
      disabledExpr,
      notesPanelId,
      attributes
    };
  }

  private static parseAttributeTokens(input: string): { key: string; value?: string }[] {
    const tokens: { key: string; value?: string }[] = [];
    let i = 0;
    const len = input.length;

    while (i < len) {
      while (i < len && /\s/.test(input[i])) i++;
      if (i >= len) break;

      let key = '';
      while (i < len && !/\s|[:=]/.test(input[i])) {
        key += input[i++];
      }

      if (key === 'disabled' && i < len && input[i] === ':') {
        i++;
        while (i < len && /\s/.test(input[i])) i++;
        let value = '';
        while (i < len && !/\s/.test(input[i])) {
          value += input[i++];
        }
        tokens.push({ key: 'disabled', value });
        continue;
      }

      if (i < len && (input[i] === ':' || input[i] === '=')) {
        i++; // skip ':' or '='
        while (i < len && /\s/.test(input[i])) i++;

        if (i >= len) {
          tokens.push({ key });
          break;
        }

        let value = '';
        if (input[i] === '"' || input[i] === "'") {
          const quote = input[i++];
          while (i < len) {
            if (input[i] === '\\' && i + 1 < len) {
              i++;
              value += input[i++];
            } else if (input[i] === quote) {
              i++;
              break;
            } else {
              value += input[i++];
            }
          }
        } else if (input[i] === '[') {
          let depth = 0;
          let inQuote: string | null = null;
          while (i < len) {
            const ch = input[i++];
            value += ch;
            if (inQuote) {
              if (ch === '\\' && i < len) {
                value += input[i++];
              } else if (ch === inQuote) {
                inQuote = null;
              }
            } else {
              if (ch === '"' || ch === "'") {
                inQuote = ch;
              } else if (ch === '[') {
                depth++;
              } else if (ch === ']') {
                depth--;
                if (depth === 0) break;
              }
            }
          }
        } else {
          while (i < len && !/\s/.test(input[i])) {
            value += input[i++];
          }
        }
        tokens.push({ key, value });
      } else {
        tokens.push({ key });
      }
    }

    return tokens;
  }
}
