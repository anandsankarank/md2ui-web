import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';
import { MarkdownInput, MarkdownInputParser } from '../../entity/MarkdownInput.js';
import { nextDeterministicId } from '../../utility/DeterministicId.js';

export class MarkdownInputHandler implements MarkdownLineHandler {
  readonly priority = 5;
  readonly name = 'MarkdownInputHandler';

  private activeInput: Partial<MarkdownInput> | null = null;
  private inNotes = false;
  private notesBuffer: string[] = [];

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    if (this.activeInput) return true;
    return trimmed.startsWith('???');
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();

    if (this.activeInput) {
      const isClosingInput = trimmed === '???';
      const isFenceInterrupt = trimmed === ':::' || trimmed.startsWith(':::') || trimmed.startsWith('###') || trimmed.startsWith('===') || (trimmed.startsWith('???') && trimmed !== '???') || trimmed.startsWith('!!!');

      if (isClosingInput || isFenceInterrupt) {
        // Closing active multi-line input
        if (this.notesBuffer.length > 0) {
          this.activeInput.notes = this.notesBuffer.join('\n').trim();
        }

        const input: MarkdownInput = {
          id: this.activeInput.id || nextDeterministicId('input'),
          typeOf: this.activeInput.typeOf || 'text',
          label: this.activeInput.label || this.activeInput.id || '',
          placeholder: this.activeInput.placeholder,
          defaultValue: this.activeInput.defaultValue,
          min: this.activeInput.min,
          max: this.activeInput.max,
          step: this.activeInput.step,
          lines: this.activeInput.lines,
          group: this.activeInput.group,
          options: this.activeInput.options,
          style: this.activeInput.style,
          secure: this.activeInput.secure,
          required: this.activeInput.required,
          rules: this.activeInput.rules || [],
          disabled: this.activeInput.disabled,
          disabledExpr: this.activeInput.disabledExpr,
          notes: this.activeInput.notes,
          notesPanelId: this.activeInput.notesPanelId,
          attributes: this.activeInput.attributes || {}
        };

        context.emitTag({
          name: 'input',
          isStart: false,
          input,
          attributes: { id: input.id }
        });

        this.activeInput = null;
        this.inNotes = false;
        this.notesBuffer = [];

        if (isClosingInput) {
          return true;
        }
        return false;
      }

      if (trimmed === '---') {
        this.inNotes = true;
        return true;
      }

      if (this.inNotes) {
        this.notesBuffer.push(line);
        return true;
      }

      // Attribute line key: value
      const colonIdx = trimmed.indexOf(':');
      if (colonIdx !== -1) {
        const key = trimmed.slice(0, colonIdx).trim();
        const value = trimmed.slice(colonIdx + 1).trim();

        if (key === 'label') this.activeInput.label = value.replace(/^['"]|['"]$/g, '');
        else if (key === 'widget' || key === 'typeOf') {
          const lowerVal = value.toLowerCase().trim();
          if (lowerVal === 'email') this.activeInput.typeOf = 'email';
          else if (lowerVal === 'phone' || lowerVal === 'tel') this.activeInput.typeOf = 'phone';
          else this.activeInput.typeOf = MarkdownInputParser.inferTypeOf(value);
        }
        else if (key === 'type') {
          if (!this.activeInput.attributes) this.activeInput.attributes = {};
          this.activeInput.attributes.type = value;
          const lowerVal = value.toLowerCase().trim();
          if (lowerVal === 'email') this.activeInput.typeOf = 'email';
          else if (lowerVal === 'phone' || lowerVal === 'tel') this.activeInput.typeOf = 'phone';
          else this.activeInput.typeOf = MarkdownInputParser.inferTypeOf(value);
        }
        else if (key === 'placeholder') this.activeInput.placeholder = value.replace(/^['"]|['"]$/g, '');
        else if (key === 'default' || key === 'defaultValue') this.activeInput.defaultValue = value;
        else if (key === 'min') this.activeInput.min = Number(value);
        else if (key === 'max') this.activeInput.max = Number(value);
        else if (key === 'step') this.activeInput.step = Number(value);
        else if (key === 'lines') this.activeInput.lines = Number(value);
        else if (key === 'group') this.activeInput.group = value;
        else if (key === 'style') this.activeInput.style = value;
        else if (key === 'secure') this.activeInput.secure = value === 'true';
        else if (key === 'disabled') {
          if (value.startsWith('!')) {
            this.activeInput.disabledExpr = value;
          } else if (value === 'true') {
            this.activeInput.disabled = true;
          } else {
            this.activeInput.disabledExpr = value;
          }
        } else if (key === 'required') {
          if (!value || value === 'true') {
            this.activeInput.required = true;
          } else if (value === 'false') {
            this.activeInput.required = false;
          } else {
            this.activeInput.required = value.replace(/^['"]|['"]$/g, '');
          }
        } else if (key === 'notes' && value.startsWith('>>>')) {
          this.activeInput.notesPanelId = value.slice(3).trim();
        } else if (key === 'options') {
          try {
            this.activeInput.options = JSON.parse(value.replace(/'/g, '"'));
          } catch {
            this.activeInput.options = value.replace(/^\[|\]$/g, '').split(',').map(s => s.trim());
          }
        } else if (key === 'rule') {
          const parts = value.split('->').map(s => s.trim());
          if (!this.activeInput.rules) this.activeInput.rules = [];
          this.activeInput.rules.push({ expr: parts[0], message: parts[1]?.replace(/^['"]|['"]$/g, '') || 'Invalid' });
        } else {
          if (!this.activeInput.attributes) this.activeInput.attributes = {};
          this.activeInput.attributes[key] = value;
        }
      }
      return true;
    }

    // Try single-line input declaration first
    // If it's just "??? id" with no quotes and no inline parameters, it opens a multi-line input block!
    const rest = trimmed.slice(3).trim();
    const isMultiLineStart = rest.length > 0 && !rest.includes('"') && !rest.includes("'") && !rest.includes('=') && !rest.includes(' ') && !rest.includes(':');

    if (isMultiLineStart) {
      context.closeImplicitBlocks();
      this.activeInput = {
        id: rest,
        typeOf: 'text',
        label: rest,
        rules: [],
        attributes: {}
      };
      this.inNotes = false;
      this.notesBuffer = [];

      context.emitTag({
        name: 'input',
        isStart: true,
        attributes: { id: rest }
      });
      return true;
    }

    // Otherwise single-line declaration
    const parsed = MarkdownInputParser.parseSingleLine(line);
    if (parsed) {
      context.closeImplicitBlocks();
      context.emitTag({
        name: 'input',
        isStart: true,
        input: parsed,
        attributes: { id: parsed.id }
      });
      context.emitTag({
        name: 'input',
        isStart: false,
        input: parsed,
        attributes: { id: parsed.id }
      });
      return true;
    }

    return false;
  }

  finalize(context: MarkdownParserContext): void {
    if (this.activeInput) {
      this.handle('???', context);
    }
  }

  reset(): void {
    this.activeInput = null;
    this.inNotes = false;
    this.notesBuffer = [];
  }
}
