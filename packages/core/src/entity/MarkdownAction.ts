export type MarkdownActionStyle =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'destructive'
  | 'plain'
  | 'processing'
  | 'chevron'
  | 'cell'
  | string; // for custom namespaced styles like app:pillWithIcon

export interface MarkdownActionTrigger {
  type:
    | 'action'
    | 'event'
    | 'open-panel'
    | 'url'
    | 'set'
    | 'submit'
    | 'sequence'
    | 'toggle'
    | 'clear'
    | 'insert'
    | 'delete'
    | 'insert-item'
    | 'remove-item'
    | 'copy'
    | 'clipboard';
  payload: string;
  assignments?: Record<string, string>; // for set: a=1, b=2
  triggers?: MarkdownActionTrigger[]; // for compound sequence: trigger1; trigger2
}

export interface MarkdownAction {
  id: string;
  label: string;
  trigger: MarkdownActionTrigger;
  style: MarkdownActionStyle;
  icon?: string;
  disabled?: boolean;
  disabledExpr?: string;
  panelId?: string;
  attributes: Record<string, string>;
  isCustomStyle?: boolean;
}

export class MarkdownActionHelper {
  static parseSingleTrigger(raw: string): MarkdownActionTrigger {
    let trimmed = raw.trim().replace(/^<|>$/g, '').trim();

    if (trimmed.startsWith('action:')) {
      trimmed = trimmed.slice(7).trim();
    }

    if (trimmed.startsWith('set:')) {
      const body = trimmed.slice(4).trim();
      const assignments: Record<string, string> = {};
      const regex = /([^;=,]+)\s*=\s*([^;]+?)(?=(?:[,;]\s*[\w.]+\s*=|$))/g;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(body)) !== null) {
        const k = match[1].trim();
        const v = match[2].trim();
        assignments[k] = v;
      }
      return { type: 'set', payload: body, assignments };
    }

    if (trimmed.startsWith('copy:') || trimmed.startsWith('clipboard:')) {
      return { type: 'copy' as any, payload: trimmed.replace(/^(copy|clipboard):/, '').trim() };
    }

    if (trimmed.startsWith('toggle:')) {
      return { type: 'toggle', payload: trimmed.slice(7).trim() };
    }

    if (trimmed.startsWith('clear:')) {
      return { type: 'clear', payload: trimmed.slice(6).trim() };
    }

    if (trimmed.startsWith('delete:') || trimmed.startsWith('remove:') || trimmed.startsWith('remove-item:')) {
      return { type: 'delete', payload: trimmed.replace(/^(delete|remove|remove-item):/, '').trim() };
    }

    if (trimmed.startsWith('insert:') || trimmed.startsWith('push:') || trimmed.startsWith('insert-item:')) {
      return { type: 'insert', payload: trimmed.replace(/^(insert|push|insert-item):/, '').trim() };
    }

    if (trimmed.startsWith('openExample:')) {
      return { type: 'openExample' as any, payload: trimmed.slice(12).trim() };
    }

    if (trimmed.startsWith('submit:') || trimmed.startsWith('submit(') || trimmed === 'submit') {
      let payload = trimmed.replace(/^submit:?/, '').trim();
      const parenMatch = payload.match(/^\(([^)]*)\)$/);
      if (parenMatch) {
        payload = parenMatch[1].trim();
      }
      return { type: 'submit', payload };
    }

    if (trimmed.startsWith('open-panel:') || trimmed.startsWith('panel:')) {
      return { type: 'open-panel', payload: trimmed.replace(/^(open-panel|panel):/, '').trim().replace(/^>>>\s*/, '') };
    }

    if (trimmed.startsWith('>>>')) {
      return { type: 'open-panel', payload: trimmed.replace(/^>>>\s*/, '').trim() };
    }

    if (trimmed.startsWith('event:')) {
      return { type: 'event', payload: trimmed.slice(6).trim() };
    }

    if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('open-url:') || trimmed.startsWith('url:')) {
      return { type: 'url', payload: trimmed.replace(/^(open-url|url):/, '').trim() };
    }

    return { type: 'action', payload: trimmed };
  }

  /**
   * Parses trigger strings like:
   * "action:submitOrder"
   * "event:checkoutStarted"
   * "open-panel:receiptPanel"
   * "set: step = 2, status = 'active'"
   * "action:open-panel:deliveryPolicy; set:shippingOption=shipGround"
   */
  static parseTrigger(raw: string): MarkdownActionTrigger {
    let trimmed = raw.trim().replace(/^<|>$/g, '').trim();

    if (trimmed.startsWith('action:')) {
      trimmed = trimmed.slice(7).trim();
    }

    // Split compound sequence on semicolons outside of quotes and parentheses
    const parts: string[] = [];
    let current = '';
    let inQuote = false;
    let quoteChar = '';
    let parenDepth = 0;

    for (let i = 0; i < trimmed.length; i++) {
      const char = trimmed[i];
      if ((char === '"' || char === "'") && (i === 0 || trimmed[i - 1] !== '\\')) {
        if (!inQuote) {
          inQuote = true;
          quoteChar = char;
        } else if (char === quoteChar) {
          inQuote = false;
        }
      } else if (!inQuote) {
        if (char === '(') parenDepth++;
        else if (char === ')') parenDepth--;
      }

      if (char === ';' && !inQuote && parenDepth === 0) {
        if (current.trim()) parts.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    if (current.trim()) parts.push(current.trim());

    if (parts.length <= 1) {
      return this.parseSingleTrigger(trimmed);
    }

    const subTriggers = parts.map(p => this.parseSingleTrigger(p));
    const mergedAssignments: Record<string, string> = {};

    for (const st of subTriggers) {
      if (st.assignments) {
        Object.assign(mergedAssignments, st.assignments);
      }
    }

    const primary = subTriggers.find(t => t.type === 'open-panel' || t.type === 'submit') || subTriggers[0];

    return {
      type: primary.type,
      payload: primary.payload,
      assignments: Object.keys(mergedAssignments).length > 0 ? mergedAssignments : undefined,
      triggers: subTriggers
    };
  }

  /**
   * Parses style token inside {...}
   * e.g. "{primary, icon: gear}" or "{destructive}" or "{app:pillWithIcon}"
   */
  static parseStyleAttributes(attrStr: string): {
    style: MarkdownActionStyle;
    icon?: string;
    attributes: Record<string, string>;
  } {
    const clean = attrStr.replace(/^\{|\}$/g, '').trim();
    let style: MarkdownActionStyle = 'secondary';
    let icon: string | undefined;
    const attributes: Record<string, string> = {};

    if (!clean) {
      return { style, icon, attributes };
    }

    // If clean contains commas outside quotes, split by top-level commas
    const hasCommas = /(?:^|[^"']),(?:[^"']|$)/.test(clean);

    if (hasCommas) {
      // Split by commas outside quotes
      const parts: string[] = [];
      let cur = '';
      let inQuote: string | null = null;
      for (let i = 0; i < clean.length; i++) {
        const ch = clean[i];
        if ((ch === '"' || ch === "'") && (i === 0 || clean[i - 1] !== '\\')) {
          if (!inQuote) inQuote = ch;
          else if (inQuote === ch) inQuote = null;
          cur += ch;
        } else if (ch === ',' && !inQuote) {
          if (cur.trim()) parts.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      if (cur.trim()) parts.push(cur.trim());

      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        const eqIdx = part.search(/[:=]/);
        if (eqIdx !== -1) {
          const k = part.slice(0, eqIdx).trim();
          const rawV = part.slice(eqIdx + 1).trim();
          const v = rawV.replace(/^["']|["']$/g, '');
          attributes[k] = v;
          if (k === 'style') style = v;
          else if (k === 'icon') icon = v;
        } else {
          if (i === 0) {
            style = part;
          } else {
            attributes[part] = 'true';
          }
        }
      }
    } else {
      // Space-separated tokens (e.g. ghost disabled="headphoneQty <= 1")
      const regex = /([\w-]+)\s*[:=]\s*(?:"([^"]*)"|'([^']*)'|(\S+))|(\S+)/g;
      let match: RegExpExecArray | null;
      let isFirst = true;

      while ((match = regex.exec(clean)) !== null) {
        if (match[1]) {
          const k = match[1];
          const v = match[2] ?? match[3] ?? match[4];
          attributes[k] = v;
          if (k === 'style') style = v;
          else if (k === 'icon') icon = v;
        } else if (match[5]) {
          const flag = match[5].trim();
          if (flag) {
            if (isFirst && !['disabled', 'loading', 'active'].includes(flag)) {
              style = flag;
            } else {
              attributes[flag] = 'true';
            }
          }
        }
        isFirst = false;
      }
    }

    return { style, icon, attributes };
  }
}
