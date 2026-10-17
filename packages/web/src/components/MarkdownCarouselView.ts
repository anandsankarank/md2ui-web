import { ParsedBlock } from '@a-mdui/core';

export class MarkdownCarouselView {
  static canHandle(style: string): boolean {
    const s = (style || '').toLowerCase();
    return s === 'carousel' || s.split('+').includes('carousel');
  }

  static render(
    block: ParsedBlock,
    renderChildren: () => HTMLElement[],
    customClass?: string
  ): HTMLElement {
    const carousel = document.createElement('div');
    carousel.className = `mdui-carousel ${customClass || ''}`.trim();
    if (block.id) carousel.id = block.id;

    // Viewport contains the scrolling track and floating arrow buttons
    const viewport = document.createElement('div');
    viewport.className = 'mdui-carousel-viewport';

    const track = document.createElement('div');
    track.className = 'mdui-carousel-track';

    const childElements = renderChildren();
    childElements.forEach((child, index) => {
      child.classList.add('mdui-carousel-item');
      child.setAttribute('data-carousel-index', String(index));
      track.appendChild(child);
    });

    viewport.appendChild(track);

    // Prev / Next navigation arrow buttons
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'mdui-carousel-btn mdui-carousel-btn-prev';
    prevBtn.setAttribute('aria-label', 'Previous slide');
    prevBtn.innerHTML = '&#8249;'; // ‹

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'mdui-carousel-btn mdui-carousel-btn-next';
    nextBtn.setAttribute('aria-label', 'Next slide');
    nextBtn.innerHTML = '&#8250;'; // ›

    viewport.appendChild(prevBtn);
    viewport.appendChild(nextBtn);
    carousel.appendChild(viewport);

    // Pagination indicators (dots)
    const pagination = document.createElement('div');
    pagination.className = 'mdui-carousel-pagination';
    const dots: HTMLButtonElement[] = [];

    childElements.forEach((_, idx) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'mdui-carousel-dot';
      dot.setAttribute('aria-label', `Go to slide ${idx + 1}`);
      if (idx === 0) dot.classList.add('mdui-active');

      dot.addEventListener('click', () => {
        const target = track.children[idx] as HTMLElement;
        if (target) {
          track.scrollTo({
            left: target.offsetLeft - track.offsetLeft,
            behavior: 'smooth'
          });
        }
      });

      dots.push(dot);
      pagination.appendChild(dot);
    });

    carousel.appendChild(pagination);

    // Navigation arrow clicks
    prevBtn.addEventListener('click', () => {
      const itemWidth = (track.firstElementChild as HTMLElement)?.offsetWidth || 300;
      track.scrollBy({ left: -(itemWidth + 16), behavior: 'smooth' });
    });

    nextBtn.addEventListener('click', () => {
      const itemWidth = (track.firstElementChild as HTMLElement)?.offsetWidth || 300;
      track.scrollBy({ left: itemWidth + 16, behavior: 'smooth' });
    });

    // Update active pagination dot on scroll
    let scrollRaf: number | null = null;
    const updateActiveDot = () => {
      const scrollLeft = track.scrollLeft;
      const trackLeft = track.offsetLeft;
      let closestIdx = 0;
      let minDistance = Infinity;

      Array.from(track.children).forEach((child, i) => {
        const el = child as HTMLElement;
        const distance = Math.abs((el.offsetLeft - trackLeft) - scrollLeft);
        if (distance < minDistance) {
          minDistance = distance;
          closestIdx = i;
        }
      });

      dots.forEach((dot, i) => {
        if (i === closestIdx) {
          dot.classList.add('mdui-active');
        } else {
          dot.classList.remove('mdui-active');
        }
      });
    };

    track.addEventListener('scroll', () => {
      if (scrollRaf !== null) cancelAnimationFrame(scrollRaf);
      scrollRaf = requestAnimationFrame(updateActiveDot);
    }, { passive: true });

    return carousel;
  }
}
