/** $1.24M, $250K, $975K. */
export function money(amount: number, decimals = 2): string {
  const sign = amount < 0 ? '-' : '';
  const a = Math.abs(amount);
  if (a >= 1_000_000) return `${sign}$${(a / 1_000_000).toFixed(decimals)}M`;
  if (a >= 1_000) return `${sign}$${Math.round(a / 1_000)}K`;
  return `${sign}$${Math.round(a)}`;
}

/** Compact range "$3.8–4.4M". */
export function moneyRange(lo: number, hi: number): string {
  if (lo >= 1_000_000 && hi >= 1_000_000) return `$${(lo / 1e6).toFixed(1)}–${(hi / 1e6).toFixed(1)}M`;
  return `${money(lo)}–${money(hi)}`;
}

export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

export const pct = (v: number, digits = 0): string => `${(v * 100).toFixed(digits)}%`;

export const svPct = (saves: number, shots: number): string => (shots ? (saves / shots).toFixed(3).replace(/^0/, '') : '—');
