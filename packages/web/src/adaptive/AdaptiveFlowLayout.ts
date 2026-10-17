/**
 * AdaptiveFlowLayout: implements wrapping horizontal flow/chip/tag layout (SYNTAX.md §Flow Layout).
 */
export class AdaptiveFlowLayout {
  static apply(container: HTMLElement): void {
    container.classList.add('mdui-flow');
  }
}
