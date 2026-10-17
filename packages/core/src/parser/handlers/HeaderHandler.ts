import { MarkdownLineHandler, MarkdownParserContext } from '../MarkdownLineHandler.js';
import { MarkdownMetricDeltaParser } from '../../entity/MarkdownMetricDelta.js';

export class HeaderHandler implements MarkdownLineHandler {
  readonly priority = 16;
  readonly name = 'HeaderHandler';

  canHandle(line: string, _context: MarkdownParserContext): boolean {
    return /^#{1,6}\s+/.test(line.trim());
  }

  handle(line: string, context: MarkdownParserContext): boolean {
    context.closeImplicitBlocks();
    const trimmed = line.trim();

    // Check if this is a Metric KPI Heading with Delta Indicator
    const metric = MarkdownMetricDeltaParser.parse(trimmed);
    if (metric) {
      context.emitTag({
        name: 'metric',
        isStart: true,
        metric,
        text: metric.numeral,
        attributes: {
          delta: metric.delta,
          arrow: metric.arrow,
          sentiment: metric.sentiment,
          badgeStyle: metric.badgeStyle,
          period: metric.period,
          level: metric.level
        }
      });
      context.emitTag({
        name: 'metric',
        isStart: false,
        metric,
        text: metric.numeral,
        attributes: {
          delta: metric.delta,
          arrow: metric.arrow,
          sentiment: metric.sentiment,
          badgeStyle: metric.badgeStyle,
          period: metric.period,
          level: metric.level
        }
      });
      return true;
    }

    // Standard ATX Heading
    const match = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (match) {
      const level = match[1].length;
      const text = match[2];

      context.emitTag({
        name: 'heading',
        isStart: true,
        text,
        attributes: { level }
      });
      context.emitTag({
        name: 'heading',
        isStart: false,
        text,
        attributes: { level }
      });
      return true;
    }

    return false;
  }
}
