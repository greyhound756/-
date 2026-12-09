// Pure helpers that turn engine state into display data for screens.
import {
  Activity,
  Award,
  FileText,
  MessageSquare,
  Newspaper,
  Search,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import {
  capHit,
  capFor,
  contractEndSeason,
  fullName,
  initials,
  isRfa,
  minSalaryFor,
  playerMarketValue,
  salaryInSeason,
  yearsRemaining,
  type GameState,
  type InboxMessage,
  type NewsItem,
  type Player,
  type SeasonStatLine,
  type GoalieSeasonStats,
  type SkaterSeasonStats,
} from '@/engine';
import { t, type Params } from '@/i18n';
import { money, moneyRange } from '@/utils/format';

const MONEY_PARAMS = new Set(['salary', 'amount', 'cash']);

/** Format numeric money params so i18n strings receive "$4.28M". */
export function formatParams(params: Params): Params {
  const out: Params = {};
  for (const k in params) {
    const v = params[k];
    out[k] = MONEY_PARAMS.has(k) && typeof v === 'number' ? money(v) : v;
  }
  return out;
}

export interface InboxDisplay {
  icon: LucideIcon;
  tone: 'red' | 'blue';
  title: string;
  subtitle: string;
}

const INBOX_ICON: Record<InboxMessage['kind'], { icon: LucideIcon; tone: 'red' | 'blue' }> = {
  negotiation: { icon: MessageSquare, tone: 'red' },
  contract: { icon: MessageSquare, tone: 'red' },
  injury: { icon: Activity, tone: 'red' },
  prospect: { icon: Search, tone: 'blue' },
  finance: { icon: Wallet, tone: 'blue' },
  league: { icon: Newspaper, tone: 'blue' },
  client: { icon: User, tone: 'blue' },
};

export function inboxDisplay(m: InboxMessage): InboxDisplay {
  const p = formatParams(m.params);
  const meta = INBOX_ICON[m.kind] ?? { icon: FileText, tone: 'blue' as const };
  const icon = m.titleKey === 'inbox.award.title' ? Award : meta.icon;
  return { icon, tone: meta.tone, title: t(m.titleKey, p), subtitle: t(m.bodyKey, p) };
}

export const newsText = (n: NewsItem): string => t(n.key, formatParams(n.params));

export function clientsOf(game: GameState): Player[] {
  const agency = game.agencies[game.playerAgencyId];
  return agency.clients.map((id) => game.players[id]).filter(Boolean);
}

/** Team label: club city for pro players, team name otherwise. */
export function teamLabel(game: GameState, p: Player): string {
  if ((p.level === 'main' || p.level === 'farm') && p.clubId) {
    const c = game.clubs[p.clubId];
    return p.level === 'farm' ? `${c.city} (${t('level.farm')})` : c.city;
  }
  if (p.level === 'fa') return t('level.fa');
  return p.minorTeam ?? t(`level.${p.level}`);
}

export const SATISFACTION_WARNING = 45;

export function clientSubtitle(p: Player): { text: string; negative: boolean } {
  const parts = [p.pos, t('hub.happy', { pct: Math.round(p.satisfaction) })];
  const negative = p.satisfaction < SATISFACTION_WARNING;
  if (negative) parts.push(t('hub.mayLeave'));
  if (p.injury) parts.push(t('hub.injured'));
  return { text: parts.join(' · '), negative };
}

export function currentLine(p: Player, season: number): SeasonStatLine | undefined {
  // Prefer the main-league line, else the latest line of the season.
  const lines = p.stats.filter((s) => s.season === season);
  return lines.find((l) => l.level === 'main') ?? lines[lines.length - 1];
}

/** Season totals across all main-league lines (handles mid-season moves). */
export function seasonTotals(p: Player, season: number): { skater?: SkaterSeasonStats; goalie?: GoalieSeasonStats } {
  const lines = p.stats.filter((s) => s.season === season);
  if (!lines.length) return {};
  const main = lines.filter((l) => l.level === 'main');
  const use = main.length ? main : [lines[lines.length - 1]];
  if (p.pos === 'G') {
    const g: GoalieSeasonStats = { gp: 0, w: 0, l: 0, otl: 0, sa: 0, ga: 0, so: 0 };
    for (const l of use) if (l.goalie) for (const k of Object.keys(g) as (keyof GoalieSeasonStats)[]) g[k] += l.goalie[k];
    return { goalie: g };
  }
  const s: SkaterSeasonStats = { gp: 0, g: 0, a: 0, pm: 0, pim: 0, shots: 0 };
  for (const l of use) if (l.skater) for (const k of Object.keys(s) as (keyof SkaterSeasonStats)[]) s[k] += l.skater[k];
  return { skater: s };
}

export interface ContractDisplay {
  salary: string | null;
  remaining: string;
  marketValue: string;
  badge: string | null;
  capHit: string | null;
}

export function contractDisplay(game: GameState, p: Player): ContractDisplay {
  const season = game.date.season;
  const cap = capFor(game, season);
  const min = minSalaryFor(game, season);
  const mv = playerMarketValue(p, cap, min);
  const marketValue = moneyRange(Math.max(min, mv * 0.92), mv * 1.08);
  if (!p.contract) return { salary: null, remaining: t('client.noContract'), marketValue, badge: null, capHit: null };
  const c = p.contract;
  const years = yearsRemaining(c, season);
  const ends = contractEndSeason(c) === season;
  let badge: string | null = null;
  if (ends) badge = isRfa(p) ? t('client.rfaThisSummer') : t('client.ufaThisSummer');
  const salaryNow = salaryInSeason(c, season) || c.salaries[0];
  return {
    salary: t('common.perYear', { amount: money(salaryNow) }),
    remaining: years === 1 ? t('common.season1') : t('common.seasons', { count: years }),
    marketValue,
    badge,
    capHit: money(capHit(c)),
  };
}

export { fullName, initials };
