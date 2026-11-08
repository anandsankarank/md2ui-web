import { ParsedBlock } from '@a-mdui/core';

export class MarkdownAccordionView {
  static render(
    block: ParsedBlock,
    renderDefaultChildren: () => HTMLElement[],
    renderExpandedChildren: () => HTMLElement[],
    customClass?: string
  ): HTMLElement {
    const accordion = document.createElement('div');
    accordion.className = `mdui-accordion ${customClass || ''}`.trim();
    accordion.id = block.id;

    const isPreOpen = block.attributes?.open === 'true' || block.isOpen === true;
    accordion.setAttribute('data-expanded', isPreOpen ? 'true' : 'false');

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'mdui-accordion-trigger';
    trigger.setAttribute('role', 'button');
    trigger.setAttribute('aria-expanded', isPreOpen ? 'true' : 'false');

    const titleSpan = document.createElement('span');
    titleSpan.className = 'mdui-accordion-title';

    const defaultElements = renderDefaultChildren();
    if (defaultElements.length > 0) {
      for (const el of defaultElements) {
        titleSpan.appendChild(el);
      }
    } else {
      titleSpan.textContent = block.attributes?.title || 'Details';
    }

    const rawStyle = block.accordionStyle || block.attributes?.accordionStyle || block.attributes?.style || 'chevron';
    const style = rawStyle.toLowerCase();

    let toggleControl: HTMLElement;
    if (style === 'showmore') {
      const showMoreBtn = document.createElement('span');
      showMoreBtn.className = 'mdui-accordion-showmore';
      showMoreBtn.textContent = isPreOpen ? 'Show less' : 'Show more';
      toggleControl = showMoreBtn;
    } else {
      const chevronSpan = document.createElement('span');
      chevronSpan.className = 'mdui-accordion-chevron';
      chevronSpan.textContent = '▼';
      toggleControl = chevronSpan;
    }

    trigger.appendChild(titleSpan);
    trigger.appendChild(toggleControl);

    const content = document.createElement('div');
    content.className = 'mdui-accordion-content';
    content.setAttribute('role', 'region');

    const expandedElements = renderExpandedChildren();
    for (const el of expandedElements) {
      content.appendChild(el);
    }

    trigger.addEventListener('click', () => {
      const isExpanded = accordion.getAttribute('data-expanded') === 'true';
      const nextState = !isExpanded;
      accordion.setAttribute('data-expanded', String(nextState));
      trigger.setAttribute('aria-expanded', String(nextState));
      if (style === 'showmore') {
        toggleControl.textContent = nextState ? 'Show less' : 'Show more';
      }
      accordion.dispatchEvent(new CustomEvent('telemetry', {
        bubbles: true,
        composed: true,
        detail: {
          component: 'accordion',
          action: nextState ? 'expand' : 'collapse',
          id: block.id
        }
      }));
    });

    accordion.appendChild(trigger);
    accordion.appendChild(content);

    return accordion;
  }
}
