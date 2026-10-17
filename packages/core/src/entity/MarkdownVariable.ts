/**
 * Recursive MarkdownVariable tree and value resolution utilities.
 */

export type MarkdownVariable =
  | { type: 'string'; value: string }
  | { type: 'number'; value: number }
  | { type: 'bool'; value: boolean }
  | { type: 'date'; value: Date }
  | { type: 'object'; value: Record<string, MarkdownVariable> }
  | { type: 'array'; value: MarkdownVariable[] };

export function wrapVariable(val: unknown): MarkdownVariable {
  if (val === null || val === undefined) {
    return { type: 'string', value: '' };
  }
  if (typeof val === 'string') {
    // Check if ISO date string
    if (/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/.test(val)) {
      const d = new Date(val);
      if (!isNaN(d.getTime())) {
        return { type: 'date', value: d };
      }
    }
    return { type: 'string', value: val };
  }
  if (typeof val === 'number') {
    return { type: 'number', value: val };
  }
  if (typeof val === 'boolean') {
    return { type: 'bool', value: val };
  }
  if (val instanceof Date) {
    return { type: 'date', value: val };
  }
  if (Array.isArray(val)) {
    return { type: 'array', value: val.map(wrapVariable) };
  }
  if (typeof val === 'object') {
    const obj: Record<string, MarkdownVariable> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      obj[k] = wrapVariable(v);
    }
    return { type: 'object', value: obj };
  }
  return { type: 'string', value: String(val) };
}

export function unwrapVariable(v: MarkdownVariable): unknown {
  switch (v.type) {
    case 'string':
    case 'number':
    case 'bool':
    case 'date':
      return v.value;
    case 'array':
      return v.value.map(unwrapVariable);
    case 'object': {
      const res: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(v.value)) {
        res[k] = unwrapVariable(val);
      }
      return res;
    }
  }
}

/**
 * Flattens nested object structures into dot-notation keys (e.g. user.name, receipt.id)
 * while also retaining raw values.
 */
export function flattenVariables(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const flattened: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    flattened[fullKey] = value;

    if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      Object.assign(flattened, flattenVariables(value as Record<string, unknown>, fullKey));
    }
  }

  return flattened;
}

/**
 * Resolves a dot-notation key (e.g. "user.profile.name") from a variables dictionary.
 */
export function resolveVariablePath(state: Record<string, unknown>, path: string): unknown {
  if (path in state) {
    return state[path];
  }
  const cleanPath = path.startsWith('@') ? path.slice(1) : path;
  if (cleanPath in state) {
    return state[cleanPath];
  }
  const parts = cleanPath.split('.');
  let current: unknown = state;
  for (const part of parts) {
    if (!current || typeof current !== 'object') {
      return undefined;
    }

    // Check array or object indexing like tasks[task-1] or items[0]
    const idxMatch = part.match(/^(\w+)\[([^\]]+)\]$/);
    if (idxMatch) {
      const arrKey = idxMatch[1];
      const indexOrId = idxMatch[2];
      const arr = (current as Record<string, unknown>)[arrKey];
      if (Array.isArray(arr)) {
        if (!isNaN(Number(indexOrId))) {
          current = arr[Number(indexOrId)];
        } else {
          current = arr.find((item: any) => item && (item.id === indexOrId || String(item.id) === String(indexOrId) || item.key === indexOrId));
        }
      } else if (arr && typeof arr === 'object') {
        current = (arr as Record<string, unknown>)[indexOrId];
      } else {
        return undefined;
      }
      continue;
    }

    if (part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return current;
}
