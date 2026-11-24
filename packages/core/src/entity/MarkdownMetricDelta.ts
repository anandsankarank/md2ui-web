export interface MarkdownMetricDelta {
  numeral: string;
  delta: string;
  arrow: '↑' | '↓' | '→';
  sentiment: 'positive' | 'negative' | 'neutral';
  badgeStyle: 'success' | 'destructive' | 'neutral' | 'warning' | 'info';
  period?: string;
  level: number;
}

export class MarkdownMetricDeltaParser {
  /**
   * Parses trailing {...} attribute from a heading line.
   * e.g. "### $128,450 {+14.2%}"
   * e.g. "### 1.18% {-0.4% good}"
   * e.g. "### 42ms {-18ms good period=\"vs previous 30 days\"}"
   */
  static parse(line: string): MarkdownMetricDelta | null {
    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (!headingMatch) return null;

    const level = headingMatch[1].length;
    const content = headingMatch[2].trim();

    const braceMatch = content.match(/^(.*?)\s*\{([^}]+)\}$/);
    if (!braceMatch) return null;

    const numeral = braceMatch[1].trim();
    const attrs = braceMatch[2].trim();

    // Check for period="..."
    let period: string | undefined;
    const periodMatch = attrs.match(/period=(?:"([^"]*)"|'([^']*)'|(\S+))/);
    if (periodMatch) {
      period = periodMatch[1] ?? periodMatch[2] ?? periodMatch[3];
    }

    const cleanAttrs = attrs.replace(/period=(?:"[^"]*"|'[^']*'|\S+)/g, '').trim();
    const tokens = cleanAttrs.split(/\s+/).filter(Boolean);

    if (tokens.length === 0) return null;

    let delta = tokens[0];
    let isStatusBadge = false;
    let badgeClass = '';

    if (delta.startsWith('.')) {
      badgeClass = delta.slice(1).toLowerCase();
      const recognized = ['success', 'destructive', 'danger', 'warning', 'info', 'primary', 'neutral', 'good', 'bad'];
      if (recognized.includes(badgeClass)) {
        isStatusBadge = true;
      } else {
        return null;
      }
    } else if (delta.startsWith('#') || delta.includes(':')) {
      // It's a CSS class, hex color, or key:value style attribute, not a delta value
      return null;
    }

    if (isStatusBadge) {
      let badgeStyle: 'success' | 'destructive' | 'neutral' | 'warning' | 'info' = 'neutral';
      let sentiment: 'positive' | 'negative' | 'neutral' = 'neutral';
      if (badgeClass === 'success' || badgeClass === 'good') {
        badgeStyle = 'success';
        sentiment = 'positive';
      } else if (badgeClass === 'destructive' || badgeClass === 'danger' || badgeClass === 'bad') {
        badgeStyle = 'destructive';
        sentiment = 'negative';
      } else if (badgeClass === 'warning') {
        badgeStyle = 'warning';
        sentiment = 'neutral';
      } else if (badgeClass === 'info' || badgeClass === 'primary') {
        badgeStyle = 'info';
        sentiment = 'neutral';
      }

      const deltaLabel = tokens[1] || badgeClass;

      return {
        numeral,
        delta: deltaLabel,
        arrow: '' as any,
        sentiment,
        badgeStyle,
        period,
        level
      };
    }

    const modifiers = tokens.slice(1).map(t => t.toLowerCase());

    const isNeutral = delta.toLowerCase() === 'neutral' || delta === '0' || delta === '0%' || delta === '0.0%';
    const isNegativeDelta = delta.startsWith('-');
    const isPositiveDelta = delta.startsWith('+');

    const isGood = modifiers.includes('good') || modifiers.includes('invert') || modifiers.includes('positive');
    const isBad = modifiers.includes('bad') || modifiers.includes('destructive') || modifiers.includes('negative');

    let arrow: '↑' | '↓' | '→' = '→';
    let sentiment: 'positive' | 'negative' | 'neutral' = 'neutral';
    let badgeStyle: 'success' | 'destructive' | 'neutral' | 'warning' | 'info' = 'neutral';

    if (isNeutral) {
      arrow = '→';
      delta = '0.0%';
      sentiment = 'neutral';
      badgeStyle = 'neutral';
    } else if (isNegativeDelta) {
      arrow = '↓';
      if (isGood) {
        // e.g. churn or latency decreased - lower is better!
        sentiment = 'positive';
        badgeStyle = 'success';
      } else {
        sentiment = 'negative';
        badgeStyle = 'destructive';
      }
    } else if (isPositiveDelta) {
      arrow = '↑';
      if (isBad) {
        // e.g. error rate increased - higher is worse!
        sentiment = 'negative';
        badgeStyle = 'destructive';
      } else {
        sentiment = 'positive';
        badgeStyle = 'success';
      }
    }

    // Direct badge overrides badge:warning etc.
    const badgeOverride = modifiers.find(m => m.startsWith('badge:'));
    if (badgeOverride) {
      const b = badgeOverride.split(':')[1] as any;
      if (['success', 'destructive', 'neutral', 'warning', 'info'].includes(b)) {
        badgeStyle = b;
      }
    }

    return {
      numeral,
      delta,
      arrow,
      sentiment,
      badgeStyle,
      period,
      level
    };
  }
}
