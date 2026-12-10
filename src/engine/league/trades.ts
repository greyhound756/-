import { capHit, capSpace } from '../contracts/contracts';
import type { Rng } from '../rng';
import type { Club, GameState, Id, Player } from '../types';
import { groupOf } from './roster';

export interface TradeResult {
  from: Club;
  to: Club;
  out: Player;
  back: Player;
}

function swapPlace(list: Id[], outId: Id, inId: Id): boolean {
  const i = list.indexOf(outId);
  if (i < 0) return false;
  list[i] = inId;
  return true;
}

/** Move two contracted players between clubs, each taking the other's roster slot. */
function executeSwap(state: GameState, a: Player, b: Player): void {
  const ca = state.clubs[a.clubId as Id];
  const cb = state.clubs[b.clubId as Id];
  const aLevel = a.level;
  const bLevel = b.level;
  if (!swapPlace(ca.roster, a.id, b.id)) swapPlace(ca.farm, a.id, b.id);
  if (!swapPlace(cb.roster, b.id, a.id)) swapPlace(cb.farm, b.id, a.id);
  a.clubId = cb.id;
  a.rightsClubId = cb.id;
  b.clubId = ca.id;
  b.rightsClubId = ca.id;
  if (a.contract) a.contract.clubId = cb.id;
  if (b.contract) b.contract.clubId = ca.id;
  a.level = bLevel;
  b.level = aLevel;
  a.minorTeam = a.level === 'farm' ? `${cb.city} ${cb.name} (farm)` : null;
  b.minorTeam = b.level === 'farm' ? `${ca.city} ${ca.name} (farm)` : null;
}

export interface TradeOptions {
  /** Only consider these destination clubs. */
  targets?: (c: Club) => boolean;
  /** Pick the return piece: lower is better. */
  score?: (back: Player, p: Player) => number;
  /** Respect full no-trade clauses (AI trades). Client-requested trades waive it. */
  respectNtc?: boolean;
}

/**
 * Trade `p` for a player of the same position group with a comparable cap hit.
 * Returns null if no club can make it work under the cap.
 */
export function tradePlayer(state: GameState, rng: Rng, p: Player, opts: TradeOptions = {}): TradeResult | null {
  if (!p.contract || !p.clubId) return null;
  if (opts.respectNtc && p.contract.ntc === 'full') return null;
  const season = state.date.season;
  const from = state.clubs[p.clubId];
  const hit = capHit(p.contract);
  const g = groupOf(p.pos);
  const score = opts.score ?? ((b: Player, x: Player) => Math.abs(b.ovr - x.ovr + 2));
  let best: { back: Player; to: Club; s: number } | null = null;
  for (const id of rng.shuffle([...state.clubOrder])) {
    if (id === from.id) continue;
    const to = state.clubs[id];
    if (opts.targets && !opts.targets(to)) continue;
    const spaceTo = capSpace(state, id, season);
    const spaceFrom = capSpace(state, from.id, season);
    for (const bid of to.roster) {
      const b = state.players[bid];
      if (!b.contract || b.injury || groupOf(b.pos) !== g || b.contract.ntc === 'full') continue;
      if (b.agencyId === state.playerAgencyId && b.id !== p.id) continue;
      const bHit = capHit(b.contract);
      if (hit - bHit > spaceTo || bHit - hit > spaceFrom) continue;
      if (Math.abs(bHit - hit) > Math.max(1_500_000, hit * 0.45)) continue;
      const s = score(b, p) + rng.next();
      if (!best || s < best.s) best = { back: b, to, s };
    }
  }
  if (!best) return null;
  executeSwap(state, p, best.back);
  return { from, to: best.to, out: p, back: best.back };
}
