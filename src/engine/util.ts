import type { GameState, Id } from './types';

/** Linear interpolation over a sorted [x, y] table. Clamps at the ends. */
export function interpolate(table: ReadonlyArray<readonly [number, number]>, x: number): number {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i];
    if (x <= x1) {
      const [x0, y0] = table[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return table[table.length - 1][1];
}

/** Step lookup: first row whose key is >= x. */
export function stepLookup<T>(table: ReadonlyArray<readonly [number, T]>, x: number): T {
  for (const [k, v] of table) if (x <= k) return v;
  return table[table.length - 1][1];
}

export function newId(state: GameState, prefix: string): Id {
  const id = `${prefix}${state.nextId.toString(36)}`;
  state.nextId++;
  return id;
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

export function removeFrom<T>(arr: T[], item: T): void {
  const i = arr.indexOf(item);
  if (i >= 0) arr.splice(i, 1);
}
