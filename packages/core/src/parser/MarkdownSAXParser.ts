import { MarkdownTag, ParsedBlock } from '../entity/MarkdownBlockType.js';
import { MarkdownGroupHelper } from '../entity/MarkdownGroup.js';
import { MarkdownHandlerRegistry } from './MarkdownHandlerRegistry.js';
import { MarkdownLineHandler, MarkdownParserContext, MarkdownSAXParserDelegate } from './MarkdownLineHandler.js';
import { MarkdownUIAccumulator } from './accumulator/MarkdownUIAccumulator.js';

export class MarkdownSAXParser {
  private registry: MarkdownHandlerRegistry;
  private variables: Record<string, unknown> = {};
  private currentLineNumber = 0;
  private delegate: MarkdownSAXParserDelegate | null = null;

  constructor(registry?: MarkdownHandlerRegistry) {
    this.registry = registry ? registry.clone() : new MarkdownHandlerRegistry();
  }

  setVariables(vars: Record<string, unknown>): void {
    this.variables = { ...vars };
  }

  getVariable(key: string): unknown {
    return this.variables[key];
  }

  getVariables(): Record<string, unknown> {
    return { ...this.variables };
  }

  setVariable(key: string, value: unknown): void {
    this.variables[key] = value;
  }

  /**
   * Streaming SAX parse: iterates through lines and emits events to delegate.
   */
  parse(markdown: string, delegate: MarkdownSAXParserDelegate): void {
    this.delegate = delegate;
    this.currentLineNumber = 0;

    const rawLines = markdown.split(/\r?\n/);
    const lines: string[] = [];
    let inCommentBlock = false;
    for (const rawLine of rawLines) {
      const trimmed = rawLine.trim();
      if (inCommentBlock) {
        if (trimmed.includes('-->')) {
          inCommentBlock = false;
        }
        continue;
      }
      if (trimmed.startsWith('<!--')) {
        if (!trimmed.includes('-->')) {
          inCommentBlock = true;
        }
        continue;
      }
      if (trimmed.startsWith(':::') && !trimmed.startsWith('::::') && trimmed.includes('|')) {
        const parsed = MarkdownGroupHelper.parseFence(trimmed);
        if (parsed.singleLineContent) {
          const cells = parsed.singleLineContent.split('|').map(c => c.trim()).filter(Boolean);
          if (cells.length > 0) {
            const firstCell = cells[0];
            const firstParts = firstCell.split(/\s+/);
            const style = firstParts[0];
            cells[0] = firstParts.slice(1).join(' ');

            lines.push(`::: ${style}`);
            for (const cell of cells) {
              if (cell.trim()) lines.push(cell.trim());
            }
            lines.push(':::');
            continue;
          }
        }
      }
      lines.push(rawLine);
    }
    const handlers = this.registry.getHandlers();

    const context: MarkdownParserContext = {
      emitTag: (tag: MarkdownTag) => {
        if (tag.isStart) {
          this.delegate?.startElement(tag);
        } else {
          this.delegate?.endElement(tag);
        }
      },
      closeImplicitBlocks: (excluding?: MarkdownLineHandler) => {
        const implicitHandlers = this.registry.getImplicitCloseHandlers();
        for (const handler of implicitHandlers) {
          if (handler !== excluding && handler.isOpen()) {
            handler.close(context);
          }
        }
      },
      getVariable: (key: string) => this.getVariable(key),
      setVariable: (key: string, value: unknown) => this.setVariable(key, value),
      lineNumber: this.currentLineNumber
    };

    for (const handler of handlers) {
      if ('reset' in handler && typeof (handler as any).reset === 'function') {
        (handler as any).reset();
      }
    }

    for (let i = 0; i < lines.length; i++) {
      this.currentLineNumber = i + 1;
      const line = lines[i];

      let handled = false;
      for (const handler of handlers) {
        if (handler.canHandle(line, context)) {
          handled = handler.handle(line, context);
          if (handled) break;
        }
      }

      if (!handled && line.trim().length > 0) {
        this.delegate.characters(line);
      }
    }

    // Flush any remaining open implicit blocks at EOF
    context.closeImplicitBlocks();
    this.delegate = null;
  }

  /**
   * Convenience high-level method: parses markdown directly into a ParsedBlock tree.
   */
  parseToBlocks(markdown: string): ParsedBlock[] {
    const accumulator = new MarkdownUIAccumulator();
    this.parse(markdown, accumulator);
    return accumulator.rootBlocks;
  }

  /**
   * Static linter method that checks for unclosed fences or syntactic warnings.
   */
  static lint(markdown: string): { line: number; message: string; severity: 'error' | 'warning' }[] {
    const diagnostics: { line: number; message: string; severity: 'error' | 'warning' }[] = [];
    const lines = markdown.split(/\r?\n/);

    let groupDepth = 0;
    let conditionalDepth = 0;
    let loopDepth = 0;
    let accordionDepth = 0;
    let inCode = false;
    let inAction = false;
    let inInput = false;
    let inPanel = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      const lineNum = i + 1;

      if (line.startsWith('```')) {
        inCode = !inCode;
      } else if (!inCode) {
        // 1. Containers :::
        if (line.startsWith(':::')) {
          if (line === ':::') {
            if (groupDepth > 0) groupDepth--;
            else diagnostics.push({ line: lineNum, message: 'Unmatched closing fence :::', severity: 'warning' });
          } else {
            // Check if single-line container: e.g. ::: neutralCard ### $120k | **MRR**
            // Or unquoted multi-token condition diagnostic (RFC §5.6.2)
            if (line.includes('|')) {
              // Self-closing single-line container
            } else {
              const unquotedMulti = line.match(/\b(if|unless)=([^\s"'][^\s]*\s+[^"'\s]+)/);
              if (unquotedMulti) {
                diagnostics.push({ line: lineNum, message: `Multi-token condition expression should be quoted: ${unquotedMulti[0]}`, severity: 'warning' });
              }
              groupDepth++;
            }
          }
        }
        // 2. Conditionals |||
        else if (line.startsWith('|||')) {
          if (line === '|||') {
            if (conditionalDepth > 0) conditionalDepth--;
            else diagnostics.push({ line: lineNum, message: 'Unmatched closing conditional fence |||', severity: 'warning' });
          } else {
            conditionalDepth++;
          }
        }
        // 3. Loops ~~~
        else if (line.startsWith('~~~')) {
          if (line === '~~~') {
            if (loopDepth > 0) loopDepth--;
            else diagnostics.push({ line: lineNum, message: 'Unmatched closing loop fence ~~~', severity: 'warning' });
          } else {
            loopDepth++;
          }
        }
        // 4. Panels >>>
        else if (line.startsWith('>>>')) {
          if (line === '>>>') {
            if (inPanel) inPanel = false;
            else diagnostics.push({ line: lineNum, message: 'Unmatched closing panel fence >>>', severity: 'warning' });
          } else {
            inPanel = true;
          }
        }
        // 5. Accordions ^^^
        else if (line.startsWith('^^^')) {
          if (line === '^^^') {
            if (accordionDepth > 0) accordionDepth--;
            else diagnostics.push({ line: lineNum, message: 'Unmatched closing accordion fence ^^^', severity: 'warning' });
          } else {
            accordionDepth++;
          }
        }
        // 6. Action block !!!
        else if (line.startsWith('!!!')) {
          if (line === '!!!') {
            if (inAction) inAction = false;
            else diagnostics.push({ line: lineNum, message: 'Unmatched closing action fence !!!', severity: 'warning' });
          } else {
            inAction = true;
          }
        }
        // 7. Input block ???
        else if (line.startsWith('???')) {
          if (line === '???') {
            if (inInput) inInput = false;
            else diagnostics.push({ line: lineNum, message: 'Unmatched closing input fence ???', severity: 'warning' });
          } else if (!line.includes('"') && !line.includes("'") && !line.includes('=')) {
            inInput = true;
          }
        }
      }
    }

    if (groupDepth > 0) {
      diagnostics.push({ line: lines.length, message: `${groupDepth} unclosed container fence(s) :::`, severity: 'warning' });
    }
    if (conditionalDepth > 0) {
      diagnostics.push({ line: lines.length, message: `${conditionalDepth} unclosed conditional fence(s) |||`, severity: 'warning' });
    }
    if (loopDepth > 0) {
      diagnostics.push({ line: lines.length, message: `${loopDepth} unclosed loop fence(s) ~~~`, severity: 'warning' });
    }
    if (accordionDepth > 0) {
      diagnostics.push({ line: lines.length, message: `${accordionDepth} unclosed accordion fence(s) ^^^`, severity: 'warning' });
    }
    if (inPanel) {
      diagnostics.push({ line: lines.length, message: 'Unclosed panel fence >>>', severity: 'warning' });
    }
    if (inCode) {
      diagnostics.push({ line: lines.length, message: 'Unclosed code block fence ```', severity: 'warning' });
    }
    if (inAction) {
      diagnostics.push({ line: lines.length, message: 'Unclosed action block fence !!!', severity: 'warning' });
    }
    if (inInput) {
      diagnostics.push({ line: lines.length, message: 'Unclosed input block fence ???', severity: 'warning' });
    }

    return diagnostics;
  }
}
