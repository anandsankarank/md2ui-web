import { nextDeterministicId } from '../utility/DeterministicId.js';

export type MarkdownGroupArchetype =
  | 'card'
  | 'positiveCard'
  | 'negativeCard'
  | 'neutralCard'
  | 'tableview'
  | 'list'
  | 'hero'
  | 'carousel'
  | 'grid'
  | 'auto'
  | 'flow'
  | 'row'
  | 'column'
  | 'plain'
  | 'spacer'
  | 'skeleton'
  | 'chart'
  | 'barChart'
  | 'horizontalBarChart'
  | 'lineChart'
  | 'areaChart'
  | 'pointChart'
  | 'scatterChart'
  | 'pieChart'
  | 'donutChart'
  | 'progressChart'
  | 'progress'
  | string;

export interface MarkdownGroup {
  id: string;
  style: MarkdownGroupArchetype;
  compoundStyles: string[]; // e.g. ['card', 'row'] for card+row
  bgImage?: string;
  condition?: string; // if: ... or unless: ...
  isCustomStyle?: boolean;
  attributes: Record<string, string>;
  isSingleLine?: boolean;
  singleLineCells?: string[]; // for single line pipe shortcut ::: card A | B
}

export class MarkdownGroupHelper {
  /**
   * Splits single-line container content on `|` only when `|` is a cell separator
   * (outside `{{ ... }}`, `[...](...)`, quotes, and not `||` or `\|`).
   */
  static splitSingleLineCells(content: string): string[] {
    const cells: string[] = [];
    let current = '';
    let inQuote: string | null = null;
    let interpDepth = 0;
    let bracketDepth = 0;
    let parenDepth = 0;

    for (let i = 0; i < content.length; i++) {
      const ch = content[i];
      if (ch === '\\' && i + 1 < content.length) {
        current += ch + content[i + 1];
        i++;
        continue;
      }

      if ((ch === '"' || ch === "'") && interpDepth === 0) {
        if (inQuote === null) {
          inQuote = ch;
        } else if (inQuote === ch) {
          inQuote = null;
        }
        current += ch;
        continue;
      }

      if (!inQuote) {
        if (ch === '{' && content[i + 1] === '{') {
          interpDepth++;
          current += '{{';
          i++;
          continue;
        }
        if (ch === '}' && content[i + 1] === '}' && interpDepth > 0) {
          interpDepth--;
          current += '}}';
          i++;
          continue;
        }
        if (interpDepth === 0) {
          if (ch === '[') bracketDepth++;
          else if (ch === ']' && bracketDepth > 0) bracketDepth--;
          else if (ch === '(') parenDepth++;
          else if (ch === ')' && parenDepth > 0) parenDepth--;
        }
      }

      if (
        ch === '|' &&
        !inQuote &&
        interpDepth === 0 &&
        bracketDepth === 0 &&
        parenDepth === 0 &&
        content[i + 1] !== '|' &&
        (i === 0 || content[i - 1] !== '|')
      ) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }

    if (current.trim().length > 0 || cells.length > 0) {
      cells.push(current.trim());
    }

    return cells;
  }

  static parseFence(line: string): {
    id: string;
    style: string;
    compoundStyles: string[];
    condition?: string;
    isCustomStyle: boolean;
    attributes: Record<string, string>;
    singleLineContent?: string;
  } {
    const trimmed = line.trim();
    const content = trimmed.replace(/^:::\s*/, '').trim();

    if (!content) {
      return {
        id: nextDeterministicId('group'),
        style: 'plain',
        compoundStyles: ['plain'],
        isCustomStyle: false,
        attributes: {}
      };
    }

    // Check if single line shortcut with pipe delimiter: e.g. ::: neutralCard ### $120k | **MRR**
    let singleLineContent: string | undefined;
    const cleanContent = content.replace(/\s*:::\s*$/, '');
    let mainHeader = cleanContent;
    const splitCells = this.splitSingleLineCells(cleanContent);
    if (splitCells.length >= 2) {
      singleLineContent = cleanContent;
    }

    // Tokenize preserving quoted strings
    const tokens: string[] = [];
    let curToken = '';
    let inQuote: string | null = null;
    for (let ci = 0; ci < mainHeader.length; ci++) {
      const ch = mainHeader[ci];
      if ((ch === '"' || ch === "'") && (inQuote === null || inQuote === ch)) {
        inQuote = inQuote === null ? ch : null;
        curToken += ch;
      } else if (/\s/.test(ch) && !inQuote) {
        if (curToken) {
          tokens.push(curToken);
          curToken = '';
        }
      } else {
        curToken += ch;
      }
    }
    if (curToken) tokens.push(curToken);

    // Join comma/plus-separated compound style tokens that have spaces after `,` or `+` (e.g. `card, elevated, grid(2)`)
    while (
      tokens.length > 1 &&
      (tokens[0].endsWith(',') ||
        tokens[0].endsWith('+') ||
        tokens[1].startsWith(',') ||
        tokens[1].startsWith('+'))
    ) {
      tokens[0] = tokens[0] + tokens.splice(1, 1)[0];
    }

    const first = tokens[0] || 'plain';

    let style = 'plain';
    let id = '';
    const attributes: Record<string, string> = {};
    let condition: string | undefined;

    // Check if first token is archetype/style or ID
    const knownArchetypes = [
      'card', 'positive-card', 'negative-card', 'neutral-card',
      'table-view', 'list', 'hero', 'carousel', 'grid', 'auto',
      'flow', 'row', 'column', 'plain', 'spacer', 'skeleton',
      'live-content', 'chart', 'bar-chart', 'horizontal-bar-chart', 'line-chart',
      'area-chart', 'point-chart', 'scatter-chart', 'pie-chart',
      'donut-chart', 'progress-chart', 'progress',
      // CamelCase variants for backwards compatibility
      'positiveCard', 'negativeCard', 'neutralCard',
      'tableview', 'liveContent', 'barChart', 'horizontalBarChart', 'lineChart',
      'areaChart', 'pointChart', 'scatterChart', 'pieChart',
      'donutChart', 'progressChart'
    ];

    const gridParenMatch = first.match(/^grid\((\d+)\)$/i);
    const isCompound = first.includes('+') || first.includes(',');
    const isNamespaced = first.includes(':') && !first.startsWith('if:') && !first.startsWith('unless:');
    const isKnown = Boolean(gridParenMatch) || knownArchetypes.includes(first) || knownArchetypes.includes(first.toLowerCase());

    let startIdx = 1;
    // RFC §6.1 & §10: Built-in archetypes, compound, namespaced, or open-ended custom archetype fallback
    if (gridParenMatch) {
      style = 'grid';
      attributes.columns = gridParenMatch[1];
    } else {
      style = first;
    }

    if (tokens[1] && !tokens[1].includes('=') && !tokens[1].includes(':') && !tokens[1].startsWith('{')) {
      if (first.toLowerCase() === 'spacer' && /^\d+(px|pt|rem)?$/.test(tokens[1])) {
        attributes.height = tokens[1];
        id = nextDeterministicId('spacer');
        startIdx = 2;
      } else {
        id = tokens[1];
        startIdx = 2;
      }
    } else {
      id = nextDeterministicId('group');
    }

    const cleanCondition = (raw: string, stripClosingParen: boolean): string => {
      let c = raw.trim();
      if (stripClosingParen && c.endsWith(')')) {
        c = c.slice(0, -1).trim();
      }
      if ((c.startsWith('"') && c.endsWith('"')) || (c.startsWith("'") && c.endsWith("'"))) {
        const inner = c.slice(1, -1);
        if (!inner.includes(c[0])) {
          c = inner.trim();
        }
      }
      return c;
    };

    // Parse inline attributes like if="..." or (if: @showExtra) or style=... or selection: @channel
    for (let ti = startIdx; ti < tokens.length; ti++) {
      let token = tokens[ti];
      let hadLeadingParen = false;
      if ((token.startsWith('{') && token.endsWith('}')) || (token.startsWith('(') && token.endsWith(')'))) {
        token = token.slice(1, -1);
      } else if (token.startsWith('(')) {
        token = token.slice(1);
        hadLeadingParen = true;
      }
      if (token === 'if:' || token === 'if=') {
        if (ti + 1 < tokens.length) {
          const firstCondToken = tokens[++ti];
          if (firstCondToken.startsWith('"') || firstCondToken.startsWith("'")) {
            condition = cleanCondition(firstCondToken, hadLeadingParen);
          } else {
            const condParts = [firstCondToken];
            while (
              ti + 1 < tokens.length &&
              !tokens[ti + 1].startsWith('{') &&
              !tokens[ti + 1].endsWith(':') &&
              !/^[a-zA-Z0-9_-]+[:=]/.test(tokens[ti + 1])
            ) {
              condParts.push(tokens[++ti]);
            }
            condition = cleanCondition(condParts.join(' '), hadLeadingParen);
          }
        }
      } else if (token.startsWith('if:') || token.startsWith('if=')) {
        const firstCond = token.slice(3);
        if (firstCond.startsWith('"') || firstCond.startsWith("'")) {
          condition = cleanCondition(firstCond, hadLeadingParen);
        } else {
          const condParts = [firstCond];
          while (
            ti + 1 < tokens.length &&
            !tokens[ti + 1].startsWith('{') &&
            !tokens[ti + 1].endsWith(':') &&
            !/^[a-zA-Z0-9_-]+[:=]/.test(tokens[ti + 1])
          ) {
            condParts.push(tokens[++ti]);
          }
          condition = cleanCondition(condParts.join(' '), hadLeadingParen);
        }
      } else if (token === 'unless:' || token === 'unless=') {
        if (ti + 1 < tokens.length) {
          const firstCondToken = tokens[++ti];
          if (firstCondToken.startsWith('"') || firstCondToken.startsWith("'")) {
            condition = `!(${cleanCondition(firstCondToken, hadLeadingParen)})`;
          } else {
            const condParts = [firstCondToken];
            while (
              ti + 1 < tokens.length &&
              !tokens[ti + 1].startsWith('{') &&
              !tokens[ti + 1].endsWith(':') &&
              !/^[a-zA-Z0-9_-]+[:=]/.test(tokens[ti + 1])
            ) {
              condParts.push(tokens[++ti]);
            }
            condition = `!(${cleanCondition(condParts.join(' '), hadLeadingParen)})`;
          }
        }
      } else if (token.startsWith('unless:') || token.startsWith('unless=')) {
        const firstCond = token.slice(7);
        if (firstCond.startsWith('"') || firstCond.startsWith("'")) {
          condition = `!(${cleanCondition(firstCond, hadLeadingParen)})`;
        } else {
          const condParts = [firstCond];
          while (
            ti + 1 < tokens.length &&
            !tokens[ti + 1].startsWith('{') &&
            !tokens[ti + 1].endsWith(':') &&
            !/^[a-zA-Z0-9_-]+[:=]/.test(tokens[ti + 1])
          ) {
            condParts.push(tokens[++ti]);
          }
          condition = `!(${cleanCondition(condParts.join(' '), hadLeadingParen)})`;
        }
      } else if (token.endsWith(':') && ti + 1 < tokens.length) {
        const k = token.slice(0, -1);
        const v = tokens[++ti].replace(/^['"]|['"]$/g, '');
        if (k === 'id') id = v;
        attributes[k] = v;
      } else if (token.includes('=')) {
        const eq = token.indexOf('=');
        const k = token.slice(0, eq);
        const v = token.slice(eq + 1).replace(/^['"]|['"]$/g, '');
        if (k === 'id') id = v;
        attributes[k] = v;
      } else if (token.includes(':')) {
        const colon = token.indexOf(':');
        const k = token.slice(0, colon);
        const v = token.slice(colon + 1).replace(/^['"]|['"]$/g, '');
        if (k === 'id') id = v;
        attributes[k] = v;
      } else {
        attributes[token] = 'true';
      }
    }

    const compoundStyles = style.split(/[+,]/).map(s => {
      const gm = s.trim().match(/^grid\((\d+)\)$/i);
      if (gm) {
        attributes.columns = gm[1];
        return 'grid';
      }
      return s.trim();
    }).filter(Boolean);
    const isCustomStyle = !isKnown && !compoundStyles.every(s => knownArchetypes.includes(s) || knownArchetypes.includes(s.toLowerCase()));
    if (condition && !attributes.if) {
      attributes.if = condition;
    }

    return {
      id,
      style,
      compoundStyles,
      condition,
      isCustomStyle,
      attributes,
      singleLineContent
    };
  }
}
