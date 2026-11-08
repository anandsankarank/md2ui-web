import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';
import { nextDeterministicId } from '../../utility/DeterministicId.js';

interface AccordionState {
  id: string;
  title: string;
  style: string;
  accordionStyle: string;
  isOpen: boolean;
  inZone: 'propertyOrDefault' | 'default' | 'expanded';
}

export class AccordionHandler implements MarkdownLineHandler {
  readonly priority = 6;
  readonly name = 'AccordionHandler';

  private currentAccordion: AccordionState | null = null;

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    const trimmed = line.trim();
    if (trimmed.startsWith('^^^')) return true;
    if (this.currentAccordion) {
      if (trimmed === 'vvv') return true;
      if (this.currentAccordion.inZone === 'propertyOrDefault') {
        if (trimmed.startsWith('style:')) return true;
        if (trimmed === '---') return true;
      }
    }
    return false;
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    const trimmed = line.trim();

    // 1. Bare closing delimiter ^^^
    if (trimmed === '^^^') {
      if (this.currentAccordion) {
        context.closeImplicitBlocks();
        const acc = this.currentAccordion;
        this.currentAccordion = null;
        context.emitTag({
          name: 'accordion',
          isStart: false,
          attributes: {
            id: acc.id,
            title: acc.title,
            style: acc.style,
            accordionStyle: acc.accordionStyle,
            open: acc.isOpen ? 'true' : 'false'
          }
        });
        return true;
      }
      return false;
    }

    // 2. Opening line: ^^^ id [open] or ^^^ id: title
    if (trimmed.startsWith('^^^')) {
      // If one is already open, implicitly close it (Sequences in SYNTAX.md)
      if (this.currentAccordion) {
        context.closeImplicitBlocks();
        const prev = this.currentAccordion;
        this.currentAccordion = null;
        context.emitTag({
          name: 'accordion',
          isStart: false,
          attributes: {
            id: prev.id,
            title: prev.title,
            style: prev.style,
            accordionStyle: prev.accordionStyle,
            open: prev.isOpen ? 'true' : 'false'
          }
        });
      }

      context.closeImplicitBlocks();
      const rest = trimmed.slice(3).trim();
      const isOpen = /\s+open$/i.test(rest);
      const cleanRest = rest.replace(/\s+open$/i, '').trim();

      let id = cleanRest;
      let title = '';
      const colonIdx = cleanRest.indexOf(':');
      if (colonIdx !== -1) {
        id = cleanRest.slice(0, colonIdx).trim();
        title = cleanRest.slice(colonIdx + 1).trim().replace(/^['"]|['"]$/g, '');
      }

      if (!id) {
        id = nextDeterministicId('acc');
      }

      this.currentAccordion = {
        id,
        title,
        style: 'chevron',
        accordionStyle: 'chevron',
        isOpen,
        inZone: 'propertyOrDefault'
      };

      context.emitTag({
        name: 'accordion',
        isStart: true,
        attributes: {
          id,
          title,
          style: 'chevron',
          accordionStyle: 'chevron',
          open: isOpen ? 'true' : 'false'
        }
      });
      return true;
    }

    // 3. Property lines in property zone
    if (this.currentAccordion && this.currentAccordion.inZone === 'propertyOrDefault') {
      if (trimmed.startsWith('style:')) {
        const rawStyle = trimmed.slice(6).trim();
        this.currentAccordion.style = rawStyle;
        this.currentAccordion.accordionStyle = rawStyle.toLowerCase() === 'showmore' ? 'showMore' : rawStyle;
        return true;
      }
      if (trimmed === '---') {
        this.currentAccordion.inZone = 'default';
        return true;
      }
    }

    // 4. vvv separator (closes default view zone; opens expanded view zone)
    if (trimmed === 'vvv' && this.currentAccordion) {
      context.closeImplicitBlocks();
      this.currentAccordion.inZone = 'expanded';
      context.emitTag({
        name: 'accordion',
        isStart: true,
        attributes: { isZone: true, zone: 'expanded' }
      });
      return true;
    }

    return false;
  }

  finalize(context: MarkdownParserContext): void {
    if (this.currentAccordion) {
      this.handle('^^^', context);
    }
  }

  reset(): void {
    this.currentAccordion = null;
  }
}

