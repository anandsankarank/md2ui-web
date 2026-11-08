import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';
import { MarkdownPanel } from '../../entity/MarkdownPanel.js';
import { nextDeterministicId } from '../../utility/DeterministicId.js';

export class MarkdownPanelHandler implements MarkdownLineHandler {
  readonly priority = 1;
  readonly name = 'MarkdownPanelHandler';

  private activePanel: MarkdownPanel | null = null;
  private buffer: string[] = [];

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    if (this.activePanel) return true;
    return trimmed.startsWith('>>>');
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();

    if (this.activePanel) {
      if (trimmed === '>>>') {
        let bodyLines = this.buffer;
        const separatorIdx = this.buffer.findIndex(l => {
          const t = l.trim();
          return t === '---' || t === '***';
        });

        if (separatorIdx !== -1) {
          const frontmatterLines = this.buffer.slice(0, separatorIdx);
          bodyLines = this.buffer.slice(separatorIdx + 1);

          for (const fmLine of frontmatterLines) {
            const trimmedFm = fmLine.trim();
            if (!trimmedFm) continue;
            const colonIdx = trimmedFm.indexOf(':');
            if (colonIdx !== -1) {
              const key = trimmedFm.slice(0, colonIdx).trim();
              const val = trimmedFm.slice(colonIdx + 1).trim().replace(/^['"]|['"]$/g, '');
              if (key === 'title') {
                this.activePanel.title = val;
              } else if (key === 'displayMode' || key === 'type') {
                this.activePanel.type = val;
                this.activePanel.displayMode = val;
                this.activePanel.attributes['displayMode'] = val;
              } else {
                this.activePanel.attributes[key] = val;
              }
            }
          }
        } else {
          let fmCount = 0;
          for (let i = 0; i < this.buffer.length; i++) {
            const trimmedLine = this.buffer[i].trim();
            if (!trimmedLine) {
              if (fmCount > 0) {
                const frontmatterLines = this.buffer.slice(0, i);
                bodyLines = this.buffer.slice(i + 1);
                for (const fmLine of frontmatterLines) {
                  const colonIdx = fmLine.indexOf(':');
                  if (colonIdx !== -1) {
                    const key = fmLine.slice(0, colonIdx).trim();
                    const val = fmLine.slice(colonIdx + 1).trim().replace(/^['"]|['"]$/g, '');
                    if (key === 'title') {
                      this.activePanel.title = val;
                    } else if (key === 'displayMode' || key === 'type') {
                      this.activePanel.type = val;
                      this.activePanel.attributes['displayMode'] = val;
                    } else {
                      this.activePanel.attributes[key] = val;
                    }
                  }
                }
              }
              break;
            }
            if (/^[a-zA-Z0-9_-]+\s*:/.test(trimmedLine)) {
              fmCount++;
            } else {
              break;
            }
          }
        }

        // Close active panel
        this.activePanel.content = bodyLines.join('\n');
        context.emitTag({
          name: 'panel',
          isStart: false,
          panel: this.activePanel,
          attributes: {
            id: this.activePanel.id,
            type: this.activePanel.type,
            title: this.activePanel.title,
            ...this.activePanel.attributes
          }
        });
        this.activePanel = null;
        this.buffer = [];
        return true;
      }
      this.buffer.push(line);
      return true;
    }

    if (trimmed.startsWith('>>>')) {
      context.closeImplicitBlocks();
      const content = trimmed.slice(3).trim();
      const parts = content.split(/\s+/);
      const idOrType = parts[0] || nextDeterministicId('panel');
      const title = parts.slice(1).join(' ').replace(/^['"]|['"]$/g, '');

      this.activePanel = {
        id: idOrType,
        type: ['sheet', 'page', 'alert', 'actionSheet'].includes(idOrType) ? idOrType : 'sheet',
        title: title || undefined,
        content: '',
        attributes: {}
      };
      this.buffer = [];

      context.emitTag({
        name: 'panel',
        isStart: true,
        panel: this.activePanel,
        attributes: { id: this.activePanel.id, type: this.activePanel.type, title: this.activePanel.title }
      });
      return true;
    }

    return false;
  }

  finalize(context: MarkdownParserContext): void {
    if (this.activePanel) {
      this.handle('>>>', context);
    }
  }

  reset(): void {
    this.activePanel = null;
    this.buffer = [];
  }
}
