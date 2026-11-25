import { MarkdownTag, ParsedBlock } from '../entity/MarkdownBlockType.js';
import { MarkdownGroupHelper } from '../entity/MarkdownGroup.js';
import { MarkdownHandlerRegistry } from './MarkdownHandlerRegistry.js';
import { MarkdownLineHandler, MarkdownParserContext, MarkdownSAXParserDelegate } from './MarkdownLineHandler.js';
import { MarkdownUIAccumulator } from './accumulator/MarkdownUIAccumulator.js';
import { resetDeterministicIds } from '../utility/DeterministicId.js';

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
    resetDeterministicIds();
    this.delegate = delegate;
    this.currentLineNumber = 0;

    const rawLines = markdown.split(/\r?\n/);

    // First pass: strip comments outside fenced code blocks
    const uncommentedLines: string[] = [];
    let inCommentBlock = false;
    let inCodeFence = false;

    for (const originalLine of rawLines) {
      let line = originalLine;
      const rawTrimmed = line.trim();

      if (!inCommentBlock && rawTrimmed.startsWith('```')) {
        inCodeFence = !inCodeFence;
        uncommentedLines.push(line);
        continue;
      }

      if (inCodeFence) {
        uncommentedLines.push(line);
        continue;
      }

      let hadComment = false;

      if (inCommentBlock) {
        hadComment = true;
        const endIdx = line.indexOf('-->');
        if (endIdx === -1) {
          continue;
        }
        inCommentBlock = false;
        line = line.slice(endIdx + 3);
      }

      while (line.includes('<!--')) {
        hadComment = true;
        const startIdx = line.indexOf('<!--');
        const endIdx = line.indexOf('-->', startIdx + 4);
        if (endIdx !== -1) {
          line = line.slice(0, startIdx) + line.slice(endIdx + 3);
        } else {
          inCommentBlock = true;
          line = line.slice(0, startIdx);
          break;
        }
      }

      if (hadComment && line.trim() === '') {
        continue;
      }

      const trimmedAfterHtml = line.trim();
      if (trimmedAfterHtml.startsWith('//') && !trimmedAfterHtml.startsWith('///')) {
        continue;
      }

      uncommentedLines.push(line);
    }

    // Count multi-line group open vs close fences to distinguish single-line `::: spacer` from `::: spacer \n :::`
    let nonSpacerOpenFences = 0;
    let closeFences = 0;
    let scanCodeFence = false;
    for (const l of uncommentedLines) {
      const t = l.trim();
      if (t.startsWith('```')) {
        scanCodeFence = !scanCodeFence;
        continue;
      }
      if (scanCodeFence) continue;
      if (t === ':::') {
        closeFences++;
      } else if (t.startsWith(':::') && !t.startsWith('::::')) {
        const isPipeSingle = MarkdownGroupHelper.splitSingleLineCells(t.replace(/^:::\s*/, '')).length >= 2;
        const isSpacer = /^:::\s*spacer\b/i.test(t);
        if (!isPipeSingle && !isSpacer) {
          nonSpacerOpenFences++;
        }
      }
    }

    const lines: string[] = [];
    inCodeFence = false;
    for (let idx = 0; idx < uncommentedLines.length; idx++) {
      const rawLine = uncommentedLines[idx];
      const trimmed = rawLine.trim();

      if (trimmed.startsWith('```')) {
        inCodeFence = !inCodeFence;
        lines.push(rawLine);
        continue;
      }

      if (inCodeFence) {
        lines.push(rawLine);
        continue;
      }

      if (trimmed.startsWith(':::') && !trimmed.startsWith('::::') && trimmed !== ':::') {
        const parsed = MarkdownGroupHelper.parseFence(trimmed);
        if (parsed.singleLineContent) {
          const rawCells = MarkdownGroupHelper.splitSingleLineCells(parsed.singleLineContent);
          if (rawCells.length >= 2) {
            const firstCell = rawCells[0].trim();
            // Tokenize firstCell preserving quotes
            const tokens: string[] = [];
            let cur = '';
            let inQ: string | null = null;
            for (let ci = 0; ci < firstCell.length; ci++) {
              const ch = firstCell[ci];
              if ((ch === '"' || ch === "'") && (inQ === null || inQ === ch)) {
                inQ = inQ === null ? ch : null;
                cur += ch;
              } else if (/\s/.test(ch) && !inQ) {
                if (cur) {
                  tokens.push(cur);
                  cur = '';
                }
              } else {
                cur += ch;
              }
            }
            if (cur) tokens.push(cur);

            const fenceTokens: string[] = [];
            let contentStartTokenIdx = tokens.length;

            if (tokens.length > 0) {
              fenceTokens.push(tokens[0]); // style
              let ti = 1;
              while (ti < tokens.length) {
                const tok = tokens[ti];
                if (tok === 'if:' || tok === 'if=' || tok === 'unless:' || tok === 'unless=') {
                  fenceTokens.push(tok);
                  ti++;
                  while (
                    ti < tokens.length &&
                    !tokens[ti].startsWith('#') &&
                    !tokens[ti].startsWith('*') &&
                    !tokens[ti].startsWith('[') &&
                    !/^[a-zA-Z0-9_-]+[:=]/.test(tokens[ti])
                  ) {
                    fenceTokens.push(tokens[ti]);
                    if (tokens[ti].endsWith('"') || tokens[ti].endsWith("'")) {
                      ti++;
                      break;
                    }
                    ti++;
                  }
                } else if (/^(?:if|unless)[:=]/i.test(tok)) {
                  fenceTokens.push(tok);
                  ti++;
                } else if (/^[a-zA-Z0-9_-]+[:=]/.test(tok)) {
                  fenceTokens.push(tok);
                  if (tok.endsWith(':') && ti + 1 < tokens.length) {
                    fenceTokens.push(tokens[++ti]);
                  }
                  ti++;
                } else if (
                  ti === 1 &&
                  /^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(tok) &&
                  ((tokens.length === 2 && rawCells.length >= 3) ||
                    (tokens.length > 2 && /^[a-zA-Z0-9_-]+[:=]/.test(tokens[2])))
                ) {
                  fenceTokens.push(tok);
                  ti++;
                } else {
                  contentStartTokenIdx = ti;
                  break;
                }
              }
            }

            rawCells[0] = tokens.slice(contentStartTokenIdx).join(' ');
            const cells = rawCells.map(c => c.trim()).filter(Boolean);

            lines.push(`::: ${fenceTokens.join(' ')}`);
            for (const cell of cells) {
              if (cell.trim()) lines.push(cell.trim());
            }
            lines.push(':::');
            continue;
          }
        }

        // Single-line `::: spacer` or `::: spacer <height>` without `|`
        if (/^:::\s*spacer(?:\s+.*)?$/i.test(trimmed)) {
          let nextNonEmpty = '';
          for (let j = idx + 1; j < uncommentedLines.length; j++) {
            if (uncommentedLines[j].trim() !== '') {
              nextNonEmpty = uncommentedLines[j].trim();
              break;
            }
          }
          const hasHeaderAttrNext = /^(?:height|size|width)\s*:/i.test(nextNonEmpty);
          const hasExplicitCloseNext = nextNonEmpty === ':::' && closeFences > nonSpacerOpenFences;

          lines.push(rawLine);
          if (!hasHeaderAttrNext && !hasExplicitCloseNext) {
            lines.push(':::');
          } else if (hasExplicitCloseNext) {
            // Consume one excess close fence count so subsequent spacers are evaluated accurately
            closeFences--;
          }
          continue;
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

    // Flush any remaining open implicit blocks and unclosed stateful fences at EOF
    context.closeImplicitBlocks();
    for (const handler of handlers) {
      handler.finalize?.(context);
    }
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

  /**
   * Resilient streaming helper: scans partial markdown text and automatically
   * appends missing closing fences (:::, |||, ~~~, ^^^, >>>, !!!, ???, ```)
   * so that in-flight streaming LLM output can be parsed into a valid AST on every frame.
   */
  static balanceStreamingFences(markdown: string): string {
    if (!markdown || !markdown.trim()) return markdown;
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

      if (line.startsWith('```')) {
        inCode = !inCode;
        continue;
      }
      if (inCode) continue;

      if (line.startsWith(':::')) {
        if (line === ':::') {
          if (groupDepth > 0) groupDepth--;
        } else if (!line.includes('|') && !/^:::\s*spacer\b/i.test(line)) {
          groupDepth++;
        }
      } else if (line.startsWith('|||')) {
        if (line === '|||') {
          if (conditionalDepth > 0) conditionalDepth--;
        } else {
          conditionalDepth++;
        }
      } else if (line.startsWith('~~~')) {
        if (line === '~~~') {
          if (loopDepth > 0) loopDepth--;
        } else {
          loopDepth++;
        }
      } else if (line.startsWith('>>>')) {
        if (line === '>>>') {
          inPanel = false;
        } else {
          inPanel = true;
        }
      } else if (line.startsWith('^^^')) {
        if (line === '^^^') {
          if (accordionDepth > 0) accordionDepth--;
        } else {
          accordionDepth++;
        }
      } else if (line.startsWith('!!!')) {
        if (line === '!!!') {
          inAction = false;
        } else {
          inAction = true;
        }
      } else if (line.startsWith('???')) {
        if (line === '???') {
          inInput = false;
        } else if (!line.includes('"') && !line.includes("'") && !line.includes('=')) {
          inInput = true;
        }
      }
    }

    let suffix = '';
    if (inCode) suffix += '\n```';
    if (inInput) suffix += '\n???';
    if (inAction) suffix += '\n!!!';
    if (inPanel) suffix += '\n>>>';
    while (accordionDepth > 0) {
      suffix += '\n^^^';
      accordionDepth--;
    }
    while (loopDepth > 0) {
      suffix += '\n~~~';
      loopDepth--;
    }
    while (conditionalDepth > 0) {
      suffix += '\n|||';
      conditionalDepth--;
    }
    while (groupDepth > 0) {
      suffix += '\n:::';
      groupDepth--;
    }

    return suffix ? markdown + suffix : markdown;
  }
}
