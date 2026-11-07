import { MarkdownImplicitCloseHandler, MarkdownLineHandler } from './MarkdownLineHandler.js';
import { MarkdownPanelHandler } from './handlers/MarkdownPanelHandler.js';
import { LoopHandler } from './handlers/LoopHandler.js';
import { DataVariableHandler } from './handlers/DataVariableHandler.js';
import { RuleDefinitionHandler } from './handlers/RuleDefinitionHandler.js';
import { MediaHandler } from './handlers/MediaHandler.js';
import { MarkdownInputHandler } from './handlers/MarkdownInputHandler.js';
import { AccordionHandler } from './handlers/AccordionHandler.js';
import { ConditionalHandler } from './handlers/ConditionalHandler.js';
import { ActionHandler } from './handlers/ActionHandler.js';
import { CodeBlockHandler } from './handlers/CodeBlockHandler.js';
import { EmptyLineHandler } from './handlers/EmptyLineHandler.js';
import { BlockquoteHandler } from './handlers/BlockquoteHandler.js';
import { GroupHandler } from './handlers/GroupHandler.js';
import { ListHandler } from './handlers/ListHandler.js';
import { TableRowHandler } from './handlers/TableRowHandler.js';
import { FootnoteDefinitionHandler } from './handlers/FootnoteDefinitionHandler.js';
import { HeaderHandler } from './handlers/HeaderHandler.js';
import { ImageHandler } from './handlers/ImageHandler.js';
import { ActionLinkHandler } from './ActionLinkHandler.js';
import { DividerHandler } from './handlers/DividerHandler.js';
import { ParagraphHandler } from './handlers/ParagraphHandler.js';

export class MarkdownHandlerRegistry {
  private handlers: MarkdownLineHandler[] = [];

  constructor() {
    this.registerDefaults();
  }

  private registerDefaults(): void {
    this.handlers = [
      new CodeBlockHandler(),           // 1 (Highest: preserves all content inside ``` blocks)
      new MarkdownPanelHandler(),       // 2
      new LoopHandler(),                // 3
      new DataVariableHandler(),        // 4
      new RuleDefinitionHandler(),      // 5
      new MediaHandler(),               // 6
      new MarkdownInputHandler(),       // 7
      new AccordionHandler(),           // 7
      new ConditionalHandler(),         // 8
      new ActionHandler(),              // 9
      new EmptyLineHandler(),           // 10
      new BlockquoteHandler(),          // 11
      new GroupHandler(),               // 12
      new ListHandler(),                // 13
      new TableRowHandler(),            // 14
      new FootnoteDefinitionHandler(),  // 15
      new HeaderHandler(),              // 16
      new ImageHandler(),               // 17
      new ActionLinkHandler(),          // 18
      new DividerHandler(),             // 19
      new ParagraphHandler()            // 20
    ];

    this.handlers.sort((a, b) => a.priority - b.priority);
  }

  getHandlers(): MarkdownLineHandler[] {
    return [...this.handlers];
  }

  getImplicitCloseHandlers(): MarkdownImplicitCloseHandler[] {
    return this.handlers.filter((h): h is MarkdownImplicitCloseHandler => 'isOpen' in h && 'close' in h);
  }

  /**
   * Creates an isolated clone of this registry (ADR 006) for concurrency safety.
   */
  clone(): MarkdownHandlerRegistry {
    return new MarkdownHandlerRegistry();
  }
}
