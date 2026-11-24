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
      let text = match[2];
      let customClass: string | undefined;

      const classMatch = text.match(/^(.*?)\s*\{(?:\.([a-zA-Z0-9_-]+)|class=["']?([^"']+)["']?)\}\s*$/);
      if (classMatch) {
        text = classMatch[1].trim();
        customClass = classMatch[2] || classMatch[3];
      }

      context.emitTag({
        name: 'heading',
        isStart: true,
        text,
        attributes: { level, ...(customClass ? { customClass } : {}) }
      });
      context.emitTag({
        name: 'heading',
        isStart: false,
        text,
        attributes: { level, ...(customClass ? { customClass } : {}) }
      });
      return true;
    }

    return false;
  }
}
