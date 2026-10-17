/**
 * AdaptiveVerticalLayout handles dynamic content measurement, optimal reading measure
 * clamping (65–75 characters per line / default 720px), container centering, and screen class detection.
 * Matches iOS AdaptiveContainerLayout.swift architecture.
 */
export interface AdaptiveVerticalLayoutOptions {
  maxContainerWidth?: number; // Defaults to 720px (typographic reading measure: 65–75 CPL)
  minContainerWidth?: number; // Defaults to 540px (modal form measure)
}

export class AdaptiveVerticalLayout {
  private resizeObserver: ResizeObserver | null = null;
  public maxContainerWidth: number = 720;
  public minContainerWidth: number = 540;

  constructor(options?: AdaptiveVerticalLayoutOptions) {
    if (options?.maxContainerWidth !== undefined) this.maxContainerWidth = options.maxContainerWidth;
    if (options?.minContainerWidth !== undefined) this.minContainerWidth = options.minContainerWidth;
  }

  attach(container: HTMLElement, onResize?: (width: number) => void): void {
    container.classList.add('mdui-container');

    const update = (availableWidth: number) => {
      // 1. Determine size class matching iOS horizontal size class
      if (availableWidth < 720) {
        container.setAttribute('data-screen-class', 'compact');
        container.removeAttribute('data-layout-contained');
      } else if (availableWidth < 1024) {
        container.setAttribute('data-screen-class', 'regular');
        container.setAttribute('data-layout-contained', 'true');
      } else {
        container.setAttribute('data-screen-class', 'wide');
        container.setAttribute('data-layout-contained', 'true');
      }

      // 2. Compute resolved inner width based on iOS computeResolvedInnerWidth()
      // Clamps to maxContainerWidth (720px, 65–75 characters per line)
      const targetWidth = availableWidth < 720 ? availableWidth : Math.min(availableWidth, this.maxContainerWidth);
      container.style.setProperty('--mdui-resolved-container-width', `${targetWidth}px`);

      onResize?.(availableWidth);
    };

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          update(entry.contentRect.width);
        }
      });
      this.resizeObserver.observe(container);
    }

    // Initial pass
    const initialWidth = container.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 720);
    update(initialWidth);
  }

  detach(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }
}
