import { MarkdownTag } from '../entity/MarkdownBlockType.js';

export interface MarkdownSAXParserDelegate {
  startElement(tag: MarkdownTag): void;
  endElement(tag: MarkdownTag): void;
  characters(text: string): void;
}

export interface MarkdownParserContext {
  emitTag(tag: MarkdownTag): void;
  closeImplicitBlocks(excluding?: MarkdownLineHandler): void;
  getVariable(key: string): unknown;
  setVariable(key: string, value: unknown): void;
  readonly lineNumber: number;
}

export interface MarkdownLineHandler {
  readonly priority: number;
  readonly name: string;
  canHandle(line: string, context: MarkdownParserContext): boolean;
  handle(line: string, context: MarkdownParserContext): boolean;
  finalize?(context: MarkdownParserContext): void;
}

export interface MarkdownImplicitCloseHandler extends MarkdownLineHandler {
  isOpen(): boolean;
  close(context: MarkdownParserContext): MarkdownTag[];
}
