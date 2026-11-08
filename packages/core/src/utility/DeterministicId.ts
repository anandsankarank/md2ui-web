//
//  DeterministicId.ts
//  AMarkdownUI (Core)
//
//  Generates deterministic, sequential fallback IDs during a parse pass so
//  re-parsing identical markdown produces stable element/action/group IDs.
//

const counters = new Map<string, number>();

export function resetDeterministicIds(): void {
  counters.clear();
}

export function nextDeterministicId(prefix: string): string {
  const next = (counters.get(prefix) ?? 0) + 1;
  counters.set(prefix, next);
  return `${prefix}-${next}`;
}

