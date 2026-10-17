/**
 * AdaptiveGridLayout: implements 160px autonomous grid (Section 4.4).
 */
export class AdaptiveGridLayout {
  static apply(container: HTMLElement): void {
    container.classList.add('mdui-grid');
  }
}
