import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';
import { MarkdownAction, MarkdownActionHelper } from '../../entity/MarkdownAction.js';
import { nextDeterministicId } from '../../utility/DeterministicId.js';

export class ActionHandler implements MarkdownLineHandler {
  readonly priority = 8;
  readonly name = 'ActionHandler';

  private inAction = false;
  private actionId = '';
  private triggerRaw = '';
  private style = 'secondary';
  private inContent = false;
  private attributes: Record<string, string> = {};
  private contentBuffer: string[] = [];

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    if (this.inAction) return true;
    return trimmed.startsWith('!!!');
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();

    if (this.inAction) {
      if (trimmed === '!!!') {
        const action: MarkdownAction = {
          id: this.actionId,
          label: this.contentBuffer.join('\n').trim() || this.actionId,
          trigger: MarkdownActionHelper.parseTrigger(this.triggerRaw),
          style: this.style,
          icon: this.attributes.icon,
          attributes: this.attributes
        };

        context.emitTag({
          name: 'action',
          isStart: false,
          action,
          text: action.label,
          attributes: { id: action.id, style: action.style }
        });

        this.inAction = false;
        this.inContent = false;
        this.contentBuffer = [];
        this.attributes = {};
        return true;
      }

      if (trimmed === '---') {
        this.inContent = true;
        return true;
      }

      if (this.inContent) {
        this.contentBuffer.push(line);
        return true;
      }

      // Metadata attributes
      const colonIdx = trimmed.indexOf(':');
      if (colonIdx !== -1) {
        const key = trimmed.slice(0, colonIdx).trim();
        const value = trimmed.slice(colonIdx + 1).trim();
        if (key === 'trigger') {
          this.triggerRaw = value;
        } else if (key === 'style') {
          this.style = value;
        } else {
          this.attributes[key] = value;
        }
      }
      return true;
    }

    if (trimmed.startsWith('!!!')) {
      context.closeImplicitBlocks();
      this.actionId = trimmed.slice(3).trim() || nextDeterministicId('action');
      this.inAction = true;
      this.inContent = false;
      this.triggerRaw = '';
      this.style = 'secondary';
      this.attributes = {};
      this.contentBuffer = [];

      context.emitTag({
        name: 'action',
        isStart: true,
        attributes: { id: this.actionId }
      });
      return true;
    }

    return false;
  }

  finalize(context: MarkdownParserContext): void {
    if (this.inAction) {
      this.handle('!!!', context);
    }
  }

  reset(): void {
    this.inAction = false;
    this.inContent = false;
    this.actionId = '';
    this.triggerRaw = '';
    this.style = 'secondary';
    this.attributes = {};
    this.contentBuffer = [];
  }
}
