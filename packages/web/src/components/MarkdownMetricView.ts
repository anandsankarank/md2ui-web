import { ParsedBlock, InlineSpan, TemplateInterpolator } from '@a-mdui/core';

export class MarkdownMetricView {
  static render(
    block: ParsedBlock,
    state: Record<string, unknown> = {},
    renderSpans?: (spans: InlineSpan[]) => DocumentFragment,
    customClass?: string
  ): HTMLElement {
    const card = document.createElement('div');
    card.className = `mdui-metric-card ${customClass || ''}`.trim();

    const metric = block.metric;
    if (!metric) return card;

    const header = document.createElement('div');
    header.className = 'mdui-metric-header';

    const numeral = document.createElement('span');
    numeral.className = 'mdui-metric-numeral';

    if (renderSpans && block.spans && block.spans.length > 0) {
      numeral.appendChild(renderSpans(block.spans));
    } else {
      numeral.textContent = TemplateInterpolator.interpolate(metric.numeral, state);
    }

    const deltaText = TemplateInterpolator.interpolate(metric.delta, state);
    const pill = document.createElement('span');
    pill.className = `mdui-metric-pill mdui-metric-pill-${metric.badgeStyle}`;
    pill.textContent = metric.arrow ? `${metric.arrow} ${deltaText}`.trim() : deltaText;

    header.appendChild(numeral);
    header.appendChild(pill);
    card.appendChild(header);

    if (metric.period) {
      const period = document.createElement('div');
      period.className = 'mdui-metric-period';
      period.textContent = TemplateInterpolator.interpolate(metric.period, state);
      card.appendChild(period);
    }

    return card;
  }
}
