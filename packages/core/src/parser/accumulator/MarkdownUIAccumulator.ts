import { MarkdownBlockKind, MarkdownTag, ParsedBlock } from '../../entity/MarkdownBlockType.js';
import { MarkdownInlineHandler } from '../MarkdownInlineHandler.js';
import { MarkdownSAXParserDelegate } from '../MarkdownLineHandler.js';
import { MarkdownCustomBody } from '../../utility/MarkdownCustomBody.js';
import { nextDeterministicId } from '../../utility/DeterministicId.js';

export class MarkdownUIAccumulator implements MarkdownSAXParserDelegate {
  private stack: ParsedBlock[] = [];
  readonly rootBlocks: ParsedBlock[] = [];

  startElement(tag: MarkdownTag): void {
    if (tag.name === 'conditional' && tag.attributes?.isBranch) {
      for (let i = this.stack.length - 1; i >= 0; i--) {
        if (this.stack[i].kind === 'conditional') {
          const condBlock = this.stack[i];
          if (tag.attributes.branch === 'else') {
            condBlock.inElse = true;
          } else if (tag.attributes.branch === 'case') {
            if (!condBlock.switchCases) condBlock.switchCases = [];
            const newCase = {
              value: tag.attributes.value,
              after: tag.attributes.after,
              announce: tag.attributes.announce,
              children: []
            };
            condBlock.switchCases.push(newCase);
            condBlock.currentCase = newCase;
            condBlock.inDefault = false;
          } else if (tag.attributes.branch === 'default') {
            condBlock.inDefault = true;
            condBlock.currentCase = undefined;
          }
          break;
        }
      }
      return;
    }

    if (tag.name === 'conditional' && tag.attributes?.isBranchAttr) {
      for (let i = this.stack.length - 1; i >= 0; i--) {
        if (this.stack[i].kind === 'conditional') {
          const condBlock = this.stack[i];
          if (condBlock.currentCase) {
            if (tag.attributes.after) condBlock.currentCase.after = tag.attributes.after;
            if (tag.attributes.announce) condBlock.currentCase.announce = tag.attributes.announce;
          } else if (tag.attributes.announce) {
            condBlock.announce = tag.attributes.announce;
          }
          break;
        }
      }
      return;
    }

    if (tag.name === 'accordion' && tag.attributes?.isZone && tag.attributes?.zone === 'expanded') {
      for (let i = this.stack.length - 1; i >= 0; i--) {
        if (this.stack[i].kind === 'accordion') {
          this.stack[i].inDefault = false;
          break;
        }
      }
      return;
    }

    const block: ParsedBlock = {
      id: tag.attributes?.id || nextDeterministicId(tag.name),
      kind: tag.name,
      rawText: tag.text || '',
      metric: tag.metric,
      action: tag.action,
      input: tag.input,
      group: tag.group,
      panel: tag.panel,
      codeLanguage: tag.attributes?.language,
      level: tag.attributes?.level,
      isOrderedList: tag.attributes?.isOrdered,
      listStart: tag.attributes?.start,
      tableAlignments: tag.attributes?.alignments,
      mediaType: tag.attributes?.mediaType,
      mediaUrl: tag.attributes?.url,
      altText: tag.attributes?.alt,
      isDividerBleed: tag.attributes?.bleed,
      condition: tag.attributes?.condition || tag.group?.condition,
      loopDataset: tag.attributes?.dataset,
      loopAlias: tag.attributes?.alias,
      accordionStyle: tag.attributes?.style,
      isOpen: tag.attributes?.open === 'true',
      isSwitch: tag.attributes?.isSwitch === true || tag.attributes?.isSwitch === 'true',
      switchVariable: tag.attributes?.switchVariable,
      announce: tag.attributes?.announce,
      switchCases: [],
      attributes: tag.attributes,
      children: [],
      defaultChildren: [],
      elseChildren: [],
      inDefault: tag.name === 'accordion'
    };

    if (tag.text) {
      block.spans = MarkdownInlineHandler.parse(tag.text);
    }

    this.stack.push(block);
  }

  characters(text: string): void {
    if (this.stack.length === 0) {
      // Create implicit paragraph if not already in a block
      this.startElement({ name: 'paragraph', isStart: true });
    }

    const current = this.stack[this.stack.length - 1];
    if (current.kind === 'conditional' || current.kind === 'accordion') {
      this.startElement({ name: 'paragraph', isStart: true });
      const p = this.stack[this.stack.length - 1];
      p.rawText = text;
      return;
    }

    if (!current.rawText) {
      current.rawText = text;
    } else {
      current.rawText += (current.rawText.endsWith('\n') ? '' : '\n') + text;
    }
  }

  endElement(tag: MarkdownTag): void {
    if (this.stack.length === 0) return;

    // Pop the matching block from stack
    const block = this.stack.pop()!;

    if (tag.input) block.input = { ...block.input, ...tag.input };
    if (tag.panel) block.panel = { ...block.panel, ...tag.panel };
    if (tag.group) {
      block.group = { ...block.group, ...tag.group };
      if (tag.group.id) block.id = tag.group.id;
    }
    if (tag.action) block.action = { ...block.action, ...tag.action };
    if (tag.attributes) {
      block.attributes = { ...block.attributes, ...tag.attributes };
      if (block.kind === 'accordion' && (tag.attributes.accordionStyle || tag.attributes.style)) {
        block.accordionStyle = tag.attributes.accordionStyle || tag.attributes.style;
      }
    }

    if (tag.text && !block.rawText) {
      block.rawText = tag.text;
    }

    // Finalize inline spans and custom body if not already done
    if (block.rawText && (!block.spans || block.spans.length === 0)) {
      block.spans = MarkdownInlineHandler.parse(block.rawText);
    }

    // Set custom body for groups or custom widgets
    if (block.rawText && (block.kind === 'group' || block.kind === 'action' || block.kind === 'input')) {
      block.customBody = new MarkdownCustomBody(block.rawText);
    }

    if (this.stack.length > 0) {
      const parent = this.stack[this.stack.length - 1];
      if (parent.kind === 'conditional') {
        if (parent.inElse) {
          if (!parent.elseChildren) parent.elseChildren = [];
          parent.elseChildren.push(block);
        } else if (parent.inDefault) {
          if (!parent.defaultChildren) parent.defaultChildren = [];
          parent.defaultChildren.push(block);
        } else if (parent.currentCase) {
          if (!parent.currentCase.children) parent.currentCase.children = [];
          parent.currentCase.children.push(block);
        } else {
          if (!parent.children) parent.children = [];
          parent.children.push(block);
        }
      } else if (parent.kind === 'accordion' && parent.inDefault) {
        if (!parent.defaultChildren) parent.defaultChildren = [];
        parent.defaultChildren.push(block);
      } else {
        if (!parent.children) parent.children = [];
        parent.children.push(block);
      }
    } else {
      this.rootBlocks.push(block);
    }
  }

  reset(): void {
    this.stack = [];
    this.rootBlocks.length = 0;
  }
}
