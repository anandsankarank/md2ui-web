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
        id: `group_${Math.random().toString(36).slice(2, 8)}`,
        style: 'plain',
        compoundStyles: ['plain'],
        isCustomStyle: false,
        attributes: {}
      };
    }

    // Check if single line shortcut with pipe delimiter: e.g. ::: neutralCard ### $120k | **MRR**
    let singleLineContent: string | undefined;
    let mainHeader = content;
    const pipeIdx = content.indexOf('|');
    if (pipeIdx !== -1) {
      singleLineContent = content;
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
    const isCompound = first.includes('+');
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
        id = `spacer_${Math.random().toString(36).slice(2, 8)}`;
        startIdx = 2;
      } else {
        id = tokens[1];
        startIdx = 2;
      }
    } else {
      id = `group_${Math.random().toString(36).slice(2, 8)}`;
    }

    // Parse inline attributes like if="..." or style=... or selection: @channel
    for (let ti = startIdx; ti < tokens.length; ti++) {
      let token = tokens[ti];
      if (token.startsWith('{') && token.endsWith('}')) {
        token = token.slice(1, -1);
      }
      if (token === 'if:' || token === 'if=') {
        if (ti + 1 < tokens.length) {
          const firstCondToken = tokens[++ti];
          if (firstCondToken.startsWith('"') || firstCondToken.startsWith("'")) {
            condition = firstCondToken.replace(/^['"]|['"]$/g, '');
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
            condition = condParts.join(' ').replace(/^['"]|['"]$/g, '');
          }
        }
      } else if (token.startsWith('if:') || token.startsWith('if=')) {
        const firstCond = token.slice(3);
        if (firstCond.startsWith('"') || firstCond.startsWith("'")) {
          condition = firstCond.replace(/^['"]|['"]$/g, '');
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
          condition = condParts.join(' ').replace(/^['"]|['"]$/g, '');
        }
      } else if (token === 'unless:' || token === 'unless=') {
        if (ti + 1 < tokens.length) {
          const firstCondToken = tokens[++ti];
          if (firstCondToken.startsWith('"') || firstCondToken.startsWith("'")) {
            condition = `!(${firstCondToken.replace(/^['"]|['"]$/g, '')})`;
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
            condition = `!(${condParts.join(' ').replace(/^['"]|['"]$/g, '')})`;
          }
        }
      } else if (token.startsWith('unless:') || token.startsWith('unless=')) {
        const firstCond = token.slice(7);
        if (firstCond.startsWith('"') || firstCond.startsWith("'")) {
          condition = `!(${firstCond.replace(/^['"]|['"]$/g, '')})`;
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
          condition = `!(${condParts.join(' ').replace(/^['"]|['"]$/g, '')})`;
        }
      } else if (token.endsWith(':') && ti + 1 < tokens.length) {
        const k = token.slice(0, -1);
        const v = tokens[++ti].replace(/^['"]|['"]$/g, '');
        attributes[k] = v;
      } else if (token.includes('=')) {
        const eq = token.indexOf('=');
        const k = token.slice(0, eq);
        const v = token.slice(eq + 1).replace(/^['"]|['"]$/g, '');
        attributes[k] = v;
      } else if (token.includes(':')) {
        const colon = token.indexOf(':');
        const k = token.slice(0, colon);
        const v = token.slice(colon + 1).replace(/^['"]|['"]$/g, '');
        attributes[k] = v;
      } else {
        attributes[token] = 'true';
      }
    }

    const compoundStyles = style.split('+');
    const isCustomStyle = !isKnown && !compoundStyles.every(s => knownArchetypes.includes(s));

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
