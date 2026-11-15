import { MarkdownAction } from './MarkdownAction.js';
import { MarkdownInput } from './MarkdownInput.js';
import { MarkdownGroup } from './MarkdownGroup.js';
import { MarkdownMetricDelta } from './MarkdownMetricDelta.js';
import { MarkdownPanel } from './MarkdownPanel.js';
import { MarkdownCustomBody } from '../utility/MarkdownCustomBody.js';

export type MarkdownBlockKind =
  | 'heading'
  | 'metric'
  | 'paragraph'
  | 'blockquote'
  | 'list'
  | 'listItem'
  | 'codeBlock'
  | 'table'
  | 'tableRow'
  | 'tableCell'
  | 'image'
  | 'media'
  | 'divider'
  | 'action'
  | 'actionRow'
  | 'actionSpacer'
  | 'group'
  | 'accordion'
  | 'conditional'
  | 'switchCase'
  | 'input'
  | 'loop'
  | 'panel'
  | 'footnote'
  | 'rawText';

export interface InlineSpan {
  type: 'text' | 'bold' | 'italic' | 'boldItalic' | 'strike' | 'underline' | 'super' | 'sub' | 'code' | 'customStyle' | 'link' | 'interpolation' | 'footnoteRef';
  content: string;
  url?: string;
  action?: MarkdownAction;
  fontStyle?: string;
  colorName?: string;
  bgColor?: string;
  children?: InlineSpan[];
}

export interface ParsedBlock {
  id: string;
  kind: MarkdownBlockKind;
  rawText?: string;
  spans?: InlineSpan[];
  level?: number; // For headings (1..6)
  metric?: MarkdownMetricDelta;
  action?: MarkdownAction;
  input?: MarkdownInput;
  group?: MarkdownGroup;
  panel?: MarkdownPanel;
  codeLanguage?: string;
  isOrderedList?: boolean;
  listStart?: number;
  tableAlignments?: ('left' | 'center' | 'right')[];
  mediaType?: 'image' | 'video' | 'audio' | 'embed';
  mediaUrl?: string;
  altText?: string;
  isDividerBleed?: boolean;
  condition?: string;
  loopDataset?: string;
  loopAlias?: string;
  loopIndex?: number;
  customBody?: MarkdownCustomBody;
  attributes?: Record<string, string>;
  children?: ParsedBlock[];
  defaultChildren?: ParsedBlock[];
  elseChildren?: ParsedBlock[];
  inElse?: boolean;
  inDefault?: boolean;
  accordionStyle?: string;
  isOpen?: boolean;
  isSwitch?: boolean;
  switchVariable?: string;
  announce?: string;
  switchCases?: SwitchCaseBranch[];
  currentCase?: SwitchCaseBranch;
}

export interface SwitchCaseBranch {
  value: string;
  after?: string;
  announce?: string;
  children: ParsedBlock[];
}

export interface MarkdownTag {
  name: MarkdownBlockKind;
  isStart: boolean;
  attributes?: Record<string, any>;
  text?: string;
  metric?: MarkdownMetricDelta;
  action?: MarkdownAction;
  input?: MarkdownInput;
  group?: MarkdownGroup;
  panel?: MarkdownPanel;
}

// RFC §4.1 - §4.3: Two-layer AST types and supporting classification shapes

/**
 * Coarse flat classification for style-targeting APIs per RFC §4.3.
 */
export type BlockKind = MarkdownBlockKind;

/**
 * Unifies style archetypes per RFC §4.3.
 */
export type StyleTarget =
  | { kind: 'container'; archetype: string }
  | { kind: 'button'; style: string }
  | { kind: 'accordion'; style: string }
  | { kind: 'input'; widget: string }
  | { kind: 'custom'; name: string };

/**
 * Classifies blocks for pairwise inter-block spacing rules per RFC §4.3.
 */
export type SpacingKey =
  | { type: 'headingLevel'; level: number }
  | { type: 'headingWildcard' }
  | { type: 'kindAndStyle'; kind: MarkdownBlockKind; style: string }
  | { type: 'bareKind'; kind: MarkdownBlockKind };

/**
 * Render-time node shape carrying style-relevant payload per RFC §4.3.
 */
export interface RenderNode {
  kind: BlockKind;
  id: string;
  styleTarget?: StyleTarget;
  spacingKey?: SpacingKey;
  block: ParsedBlock;
}

/**
 * Pure, total mapping from RenderNode to BlockKind per RFC §4.3.
 */
export function getRenderNodeKind(node: RenderNode): BlockKind {
  return node.kind;
}

/**
 * Resolves a parse-time ParsedBlock into a render-time RenderNode per RFC §4.1 / §4.3.
 */
export function resolveRenderNode(block: ParsedBlock): RenderNode {
  let styleTarget: StyleTarget | undefined;
  if (block.group?.style) {
    styleTarget = { kind: 'container', archetype: block.group.style };
  } else if (block.action?.style) {
    styleTarget = { kind: 'button', style: block.action.style };
  } else if (block.accordionStyle) {
    styleTarget = { kind: 'accordion', style: block.accordionStyle };
  } else if (block.input?.typeOf) {
    styleTarget = { kind: 'input', widget: block.input.typeOf };
  }

  let spacingKey: SpacingKey;
  if (block.kind === 'heading' && block.level) {
    spacingKey = { type: 'headingLevel', level: block.level };
  } else if (styleTarget) {
    const styleName = 'archetype' in styleTarget ? styleTarget.archetype : ('style' in styleTarget ? styleTarget.style : ('widget' in styleTarget ? styleTarget.widget : styleTarget.name));
    spacingKey = { type: 'kindAndStyle', kind: block.kind, style: styleName };
  } else {
    spacingKey = { type: 'bareKind', kind: block.kind };
  }

  return {
    kind: block.kind,
    id: block.id,
    styleTarget,
    spacingKey,
    block
  };
}
