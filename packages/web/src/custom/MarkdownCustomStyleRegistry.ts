import { ParsedBlock } from '@a-mdui/core';

export interface CustomRenderContext {
  block: ParsedBlock;
  state: Record<string, unknown>;
  onStateChange: (key: string, value: unknown) => void;
  onAction: (event: CustomEvent) => void;
  renderChildren: () => HTMLElement[];
}

export type CustomBlockRenderer = (context: CustomRenderContext) => HTMLElement | string;

export class MarkdownCustomStyleRegistry {
  private customRenderers = new Map<string, CustomBlockRenderer>();
  private elementOverrides = new Map<string, CustomBlockRenderer>();

  /**
   * Registers a custom style renderer (e.g. 'app:statCard', 'custom:splitOtp').
   */
  register(styleName: string, renderer: CustomBlockRenderer): void {
    this.customRenderers.set(styleName.toLowerCase(), renderer);
  }

  /**
   * Overrides the default renderer for any built-in block element
   * (e.g. 'card', 'action', 'metric', 'table', 'input').
   */
  override(elementKind: string, renderer: CustomBlockRenderer): void {
    this.elementOverrides.set(elementKind.toLowerCase(), renderer);
  }

  getRenderer(styleName: string): CustomBlockRenderer | undefined {
    return this.customRenderers.get(styleName.toLowerCase());
  }

  getOverride(elementKind: string): CustomBlockRenderer | undefined {
    return this.elementOverrides.get(elementKind.toLowerCase());
  }

  has(styleName: string): boolean {
    return this.customRenderers.has(styleName.toLowerCase());
  }

  clear(): void {
    this.customRenderers.clear();
    this.elementOverrides.clear();
  }
}

export const globalCustomStyleRegistry = new MarkdownCustomStyleRegistry();
