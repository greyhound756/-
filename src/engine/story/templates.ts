// Story templates ("storylets"). Each one reads the world, decides if it fits a client or
// the agency right now, and offers choices whose odds depend on personality, staff,
// reputation and GM relations. Text lives in i18n under story.<id>.*

import { BRANDS, MEDIA_OUTLETS } from '../config/story';
import { contractEndSeason, salaryInSeason } from '../contracts/contracts';
import { fullName } from '../players/ratings';
import { clamp, type Rng } from '../rng';
import { clubName } from '../sim/playoffs';
import type {
  Agency,
  Club,
  GameState,
  GM,
  Player,
  StoryCategory,
  StoryEffect,
  StoryEffectKind,
} from '../types';
import { extensionSalary } from './effects';

export interface StoryCtx {
  state: GameState;
  rng: Rng;
  agency: Agency;
  p?: Player;
  club?: Club;
  gm?: GM;
  rival?: Agency;
  params: Record<string, string | number>;
}

export interface Outcome {
  effects: StoryEffect[];
  /** Schedule a follow-up situation. */
  followUp?: { templateId: string; inWeeks: number };
}

export interface ChoiceDef {
  cost?: (c: StoryCtx) => number;
  /** Probability of success; omit for a certain outcome. */
  chance?: (c: StoryCtx) => number;
  preview: [StoryEffectKind, 1 | -1][];
  outcome: (c: StoryCtx, ok: boolean) => Outcome;
}

export interface StoryTemplate {
  id: string;
  category: StoryCategory;
  scope: 'client' | 'agency';
  mood: 'good' | 'bad' | 'mixed';
  weight: number;
  /** Weeks before this template can fire again. */
  cooldown: number;
  /** Only created as a follow-up of another situation. */
  followUpOnly?: boolean;
  /** 0 = not applicable; higher = more fitting right now. */
  relevance: (c: StoryCtx) => number;
  /** Fill params; return false to abort. */
  setup?: (c: StoryCtx) => boolean | void;
  choices: ChoiceDef[];
  /** What happens if the agent never answers. */
  ignore: (c: StoryCtx) => Outcome;
}

// ---------------------------------------------------------------------------
// Helpers

const fx = (...pairs: [StoryEffectKind, number][]): StoryEffect[] => pairs.map(([kind, value]) => ({ kind, value }));
const none = (): Outcome => ({ effects: [] });

export const absWeek = (s: GameState): number => s.date.season * 52 + s.date.week;
const week = (c: StoryCtx) => c.state.date.week;
const inRegular = (c: StoryCtx) => week(c) >= 4 && week(c) <= 29;
const isClient = (c: StoryCtx) => !!c.p && c.p.agencyId === c.agency.id;
const pers = (c: StoryCtx) => c.p!.personality;
const gmRel = (c: StoryCtx) => (c.gm ? c.gm.relations[c.agency.id] ?? 0 : 0);
const staffLevel = (c: StoryCtx, role: 'scout' | 'lawyer' | 'pr' | 'finance') =>
  c.agency.staff.filter((m) => m.role === role).reduce((mx, m) => Math.max(mx, m.level), 0);
const form = (c: StoryCtx, n: number) => (c.state.story.form[c.p!.id] ?? []).slice(-n);
const formSum = (c: StoryCtx, n: number) => form(c, n).reduce((s, x) => s + x, 0);
const chance = (x: number) => clamp(x, 0.05, 0.95);
const salaryNow = (c: StoryCtx) => (c.p!.contract ? salaryInSeason(c.p!.contract, c.state.date.season) : 0);
const contractEndsThisSeason = (c: StoryCtx) => !!c.p!.contract && contractEndSeason(c.p!.contract) === c.state.date.season;
const NORTH_AMERICA = new Set(['CAN', 'USA']);

/** Money scaled by agency size so choices matter at every stage of a career. */
const scaled = (c: StoryCtx, base: number) => Math.round((base * (1 + c.agency.reputation / 60)) / 1000) * 1000;

// ---------------------------------------------------------------------------

export const TEMPLATES: StoryTemplate[] = [
  {
    id: 'slump',
    category: 'client',
    scope: 'client',
    mood: 'bad',
    weight: 1.2,
    cooldown: 6,
    relevance: (c) => {
      const p = c.p!;
      if (!isClient(c) || p.level !== 'main' || p.pos === 'G' || !inRegular(c) || form(c, 3).length < 3) return 0;
      const s = formSum(c, 3);
      return s === 0 ? 3 : s <= 1 ? 1.4 : 0;
    },
    choices: [
      { preview: [['morale', 1], ['sat', 1]], outcome: () => ({ effects: fx(['morale', 12], ['sat', 4]) }) },
      {
        cost: (c) => scaled(c, 12_000),
        chance: (c) => chance(0.55 + pers(c).professionalism / 250),
        preview: [['morale', 1], ['ovr', 1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['morale', 14], ['ovr', 1], ['sat', 6]) : fx(['morale', 4]) }),
      },
      {
        chance: (c) => chance(pers(c).professionalism / 100),
        preview: [['morale', 1], ['sat', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['morale', 9], ['sat', 2]) : fx(['morale', -10], ['sat', -8]) }),
      },
    ],
    ignore: () => ({ effects: fx(['morale', -6], ['sat', -3]) }),
  },
  {
    id: 'hotStreak',
    category: 'media',
    scope: 'client',
    mood: 'good',
    weight: 1.1,
    cooldown: 6,
    relevance: (c) => {
      const p = c.p!;
      if (!isClient(c) || p.level !== 'main' || p.pos === 'G' || !inRegular(c)) return 0;
      const s = formSum(c, 3);
      const need = p.pos === 'D' ? 5 : 7;
      return s >= need ? 2 + (s - need) * 0.3 : 0;
    },
    setup: (c) => {
      c.params.outlet = c.rng.pick(MEDIA_OUTLETS);
      c.params.points = formSum(c, 3);
      c.params.fee = scaled(c, 15_000);
    },
    choices: [
      {
        chance: (c) => chance(0.25 + pers(c).media / 100 + staffLevel(c, 'pr') * 0.05),
        preview: [['rep', 1], ['cash', 1], ['morale', -1]],
        outcome: (c, ok) => ({ effects: ok ? fx(['rep', 3], ['sat', 5], ['cash', Number(c.params.fee)]) : fx(['morale', -8], ['rep', 1]) }),
      },
      { preview: [['morale', 1]], outcome: () => ({ effects: fx(['morale', 6], ['sat', 2]) }) },
      {
        preview: [['sat', 1], ['gm', -1]],
        outcome: () => ({ effects: fx(['rep', 2], ['gm', -6], ['sat', 6], ['interest', 1]) }),
      },
    ],
    ignore: () => ({ effects: fx(['sat', -1]) }),
  },
  {
    id: 'farmFrustration',
    category: 'client',
    scope: 'client',
    mood: 'bad',
    weight: 1,
    cooldown: 8,
    relevance: (c) => {
      const p = c.p!;
      if (!isClient(c) || p.level !== 'farm' || !p.clubId || p.age < 20 || !inRegular(c)) return 0;
      const club = c.state.clubs[p.clubId];
      const worst = club.roster.map((id) => c.state.players[id]).filter((x) => x.pos === p.pos || (p.pos !== 'G' && p.pos !== 'D' && x.pos !== 'G' && x.pos !== 'D'));
      const minOvr = worst.reduce((m, x) => Math.min(m, x.ovr), 99);
      return p.ovr >= minOvr - 1 ? 2 + (p.ovr - minOvr) * 0.2 : p.ovr >= 66 ? 0.6 : 0;
    },
    choices: [
      {
        chance: (c) => chance(0.3 + gmRel(c) / 200 + (c.p!.ovr - 66) / 25),
        preview: [['sat', 1], ['gm', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['callUp', 1], ['sat', 8], ['morale', 10]) : fx(['gm', -4], ['morale', -4]) }),
      },
      {
        chance: () => 0.55,
        preview: [['sat', 1], ['gm', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['trade', 0], ['sat', 6], ['morale', 6]) : fx(['sat', -3], ['gm', -3]) }),
      },
      {
        chance: (c) => chance(pers(c).professionalism / 100),
        preview: [['ovr', 1], ['morale', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['ovr', 1], ['morale', 2]) : fx(['morale', -8], ['sat', -5]) }),
      },
    ],
    ignore: () => ({ effects: fx(['morale', -6], ['sat', -4]) }),
  },
  {
    id: 'rivalPoach',
    category: 'rival',
    scope: 'client',
    mood: 'bad',
    weight: 1.1,
    cooldown: 7,
    relevance: (c) => {
      const p = c.p!;
      if (!isClient(c) || p.satisfaction >= 78) return 0;
      const value = p.ovr >= 72 || p.potential >= 75 ? 1.5 : p.ovr >= 66 ? 0.8 : 0.3;
      return value * (1 + (75 - p.satisfaction) / 25) * (1 + p.interest * 0.15);
    },
    setup: (c) => {
      const rivals = Object.values(c.state.agencies).filter((a) => !a.isPlayer);
      if (!rivals.length) return false;
      c.rival = rivals[c.rng.weightedIndex(rivals.map((a) => a.reputation))];
      c.params.rival = c.rival.name;
      c.params.amount = Math.max(5_000, Math.round((salaryNow(c) * c.agency.commissionRate) / 2 / 1000) * 1000);
    },
    choices: [
      {
        cost: (c) => Number(c.params.amount),
        preview: [['sat', 1], ['cash', -1]],
        outcome: () => ({ effects: fx(['sat', 15], ['interest', -1]) }),
      },
      {
        cost: (c) => scaled(c, 5_000),
        chance: (c) => chance((c.p!.satisfaction + pers(c).loyalty) / 150),
        preview: [['sat', 1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['sat', 12], ['interest', -1]) : fx(['leave', 1]) }),
      },
      {
        chance: (c) => chance((c.p!.satisfaction * 0.75 + pers(c).loyalty * 0.6) / 100),
        preview: [['sat', 1], ['leave', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['sat', 4]) : fx(['leave', 1]) }),
      },
    ],
    ignore: (c) =>
      c.rng.chance(chance((c.p!.satisfaction * 0.6 + pers(c).loyalty * 0.5) / 100)) ? { effects: fx(['sat', -3]) } : { effects: fx(['leave', 1]) },
  },
  {
    id: 'nightOut',
    category: 'media',
    scope: 'client',
    mood: 'bad',
    weight: 0.8,
    cooldown: 10,
    relevance: (c) => {
      const p = c.p!;
      if (!isClient(c) || p.level !== 'main' || !inRegular(c)) return 0;
      const pr = pers(c);
      return pr.professionalism < 45 ? 1.6 : pr.media > 70 ? 0.8 : 0.15;
    },
    setup: (c) => {
      c.params.outlet = c.rng.pick(MEDIA_OUTLETS);
      c.params.amount = scaled(c, 20_000);
    },
    choices: [
      { preview: [['rep', -1], ['gm', 1]], outcome: () => ({ effects: fx(['rep', -1], ['sat', -4], ['gm', 3], ['morale', -3]) }) },
      {
        chance: (c) => chance(0.3 + staffLevel(c, 'pr') * 0.1),
        preview: [['rep', 1], ['rep', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['rep', 1], ['sat', 4]) : fx(['rep', -5], ['gm', -8], ['sat', -2]) }),
      },
      {
        cost: (c) => Number(c.params.amount),
        chance: () => 0.85,
        preview: [['gm', 1], ['cash', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['gm', 2], ['sat', 3]) : fx(['rep', -2]) }),
      },
    ],
    ignore: () => ({ effects: fx(['rep', -3], ['gm', -5]) }),
  },
  {
    id: 'sponsor',
    category: 'money',
    scope: 'client',
    mood: 'good',
    weight: 1,
    cooldown: 8,
    relevance: (c) => {
      const p = c.p!;
      if (!isClient(c) || p.level !== 'main') return 0;
      return p.ovr >= 80 ? 2.2 : p.ovr >= 74 ? 1.2 : formSum(c, 3) >= 6 ? 1 : 0;
    },
    setup: (c) => {
      const p = c.p!;
      c.params.brand = c.rng.pick(BRANDS);
      const deal = Math.round((40_000 + Math.max(0, p.ovr - 70) ** 2 * 3_500 + pers(c).media * 800) / 5_000) * 5_000;
      c.params.deal = deal;
      c.params.fee = Math.round(deal * 0.15);
    },
    choices: [
      { preview: [['cash', 1], ['sat', 1]], outcome: (c) => ({ effects: fx(['cash', Number(c.params.fee)], ['sat', 6], ['morale', 2]) }) },
      {
        chance: (c) => chance(0.3 + c.agency.reputation / 200 + staffLevel(c, 'lawyer') * 0.06),
        preview: [['cash', 1], ['sat', -1]],
        outcome: (c, ok) => ({ effects: ok ? fx(['cash', Math.round(Number(c.params.fee) * 1.6)], ['sat', 9], ['rep', 1]) : fx(['sat', -4]) }),
      },
      {
        preview: [['rep', 1], ['sat', -1]],
        outcome: (c) => ({ effects: pers(c).greed > 60 ? fx(['sat', -8]) : fx(['sat', 2], ['rep', 1]) }),
      },
    ],
    ignore: () => ({ effects: fx(['sat', -4]) }),
  },
  {
    id: 'homesick',
    category: 'client',
    scope: 'client',
    mood: 'bad',
    weight: 1,
    cooldown: 12,
    relevance: (c) => {
      const p = c.p!;
      if (!isClient(c) || p.age > 21 || NORTH_AMERICA.has(p.nationality)) return 0;
      if (p.level !== 'main' && p.level !== 'farm') return 0;
      return c.state.story.flags[`homesick:${p.id}`] === c.state.date.season ? 0 : 1.8;
    },
    setup: (c) => {
      c.state.story.flags[`homesick:${c.p!.id}`] = c.state.date.season;
      c.params.amount = scaled(c, 10_000);
    },
    choices: [
      { cost: (c) => Number(c.params.amount), preview: [['morale', 1], ['sat', 1]], outcome: () => ({ effects: fx(['morale', 18], ['sat', 10]) }) },
      {
        chance: () => 0.6,
        preview: [['morale', 1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['morale', 12], ['sat', 4]) : fx(['morale', -4]) }),
      },
      { preview: [['morale', -1], ['sat', -1]], outcome: () => ({ effects: fx(['morale', -12], ['sat', -6]) }) },
    ],
    ignore: () => ({ effects: fx(['morale', -8], ['sat', -4]) }),
  },
  {
    id: 'coachConflict',
    category: 'client',
    scope: 'client',
    mood: 'bad',
    weight: 0.9,
    cooldown: 10,
    relevance: (c) => {
      const p = c.p!;
      if (!isClient(c) || p.level !== 'main' || !inRegular(c)) return 0;
      return p.morale < 45 ? 2 : p.morale < 55 ? 0.8 : 0.2;
    },
    choices: [
      {
        chance: (c) => chance(0.4 + gmRel(c) / 200 + pers(c).professionalism / 300),
        preview: [['morale', 1], ['gm', 1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['morale', 12], ['gm', 3]) : fx(['gm', -5], ['morale', -3]) }),
      },
      {
        chance: () => 0.6,
        preview: [['sat', 1], ['gm', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['trade', 0], ['sat', 5], ['morale', 8]) : fx(['gm', -8], ['sat', -2]) }),
      },
      {
        chance: (c) => chance(pers(c).professionalism / 100),
        preview: [['morale', 1], ['sat', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['morale', 4]) : fx(['morale', -10], ['sat', -6]) }),
      },
    ],
    ignore: () => ({ effects: fx(['morale', -6], ['sat', -3]) }),
  },
  {
    id: 'extensionWindow',
    category: 'gm',
    scope: 'client',
    mood: 'good',
    weight: 1.3,
    cooldown: 6,
    relevance: (c) => {
      const p = c.p!;
      if (!isClient(c) || p.level !== 'main' || !c.gm || !contractEndsThisSeason(c)) return 0;
      if (week(c) < 8 || week(c) > 26) return 0;
      if (c.state.story.flags[`ext:${p.id}`] === c.state.date.season) return 0;
      return p.ovr >= 70 ? 2.5 : 1;
    },
    setup: (c) => {
      const p = c.p!;
      c.state.story.flags[`ext:${p.id}`] = c.state.date.season;
      const factor = 0.98 - c.gm!.traits.frugality / 1000 + gmRel(c) / 2000;
      c.params.salary = extensionSalary(c.state, p, factor);
      c.params.years = clamp(p.age <= 26 ? c.rng.int(3, 6) : p.age <= 31 ? c.rng.int(2, 4) : 1, 1, 8);
      c.params.bump = 0;
    },
    choices: [
      {
        preview: [['sat', 1], ['gm', 1]],
        outcome: (c) => ({ effects: fx(['extend', Number(c.params.years)], ['gm', 5], ['sat', pers(c).greed > 70 ? -2 : 6], ['morale', 4]) }),
      },
      {
        chance: (c) => chance(0.5 - c.gm!.traits.frugality / 300 + gmRel(c) / 300 + staffLevel(c, 'lawyer') * 0.05),
        preview: [['sat', 1], ['gm', -1]],
        outcome: (c, ok) => {
          if (ok) c.params.bump = 0.08;
          return { effects: ok ? fx(['extend', Number(c.params.years)], ['sat', 9], ['gm', -1]) : fx(['gm', -4], ['sat', -1]) };
        },
      },
      {
        preview: [['sat', 1], ['gm', -1]],
        outcome: (c) => ({ effects: fx(['gm', -3], ['sat', pers(c).ambition > 60 || pers(c).greed > 60 ? 5 : -3]) }),
      },
    ],
    ignore: () => ({ effects: fx(['gm', -3]) }),
  },
  {
    id: 'retirementThoughts',
    category: 'client',
    scope: 'client',
    mood: 'mixed',
    weight: 1.2,
    cooldown: 8,
    relevance: (c) => {
      const p = c.p!;
      if (!isClient(c) || p.age < 33 || week(c) < 30 || week(c) > 38) return 0;
      if (c.state.story.flags[`retq:${p.id}`] === c.state.date.season) return 0;
      return 1 + (p.age - 33) * 0.5;
    },
    setup: (c) => {
      c.state.story.flags[`retq:${c.p!.id}`] = c.state.date.season;
      c.params.fee = scaled(c, 30_000);
    },
    choices: [
      {
        chance: (c) => chance(0.4 + pers(c).ambition / 200),
        preview: [['sat', 1], ['sat', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['stay', 1], ['sat', 3], ['morale', 6]) : fx(['sat', -6], ['retire', 1]) }),
      },
      { preview: [['rep', 1], ['sat', 1]], outcome: () => ({ effects: fx(['retire', 1], ['rep', 2], ['sat', 8]) }) },
      { preview: [['cash', 1], ['sat', 1]], outcome: (c) => ({ effects: fx(['retire', 1], ['cash', Number(c.params.fee)], ['sat', 5]) }) },
    ],
    ignore: none,
  },
  {
    id: 'injuryCare',
    category: 'health',
    scope: 'client',
    mood: 'mixed',
    weight: 1.4,
    cooldown: 4,
    relevance: (c) => {
      const p = c.p!;
      if (!isClient(c) || !p.injury || p.injury.weeksLeft < 4) return 0;
      if (c.state.story.flags[`inj:${p.id}`] === absWeek(c.state) - 1) return 0;
      return 2.5;
    },
    setup: (c) => {
      c.params.injury = c.p!.injury!.name;
      c.params.weeks = c.p!.injury!.weeksLeft;
      c.params.amount = scaled(c, 18_000);
    },
    choices: [
      {
        cost: (c) => Number(c.params.amount),
        chance: () => 0.75,
        preview: [['heal', 1], ['cash', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['heal', 0.4], ['morale', 6], ['sat', 5]) : fx(['heal', 0.1], ['sat', 2]) }),
      },
      { preview: [['gm', 1]], outcome: () => ({ effects: fx(['gm', 2]) }) },
      {
        chance: (c) => chance(0.35 + pers(c).professionalism / 300),
        preview: [['heal', 1], ['injure', -1]],
        outcome: (c, ok) => ({ effects: ok ? fx(['heal', 0.55], ['sat', 3], ['morale', 4]) : fx(['injure', c.rng.int(3, 6)], ['morale', -10], ['sat', -5]) }),
      },
    ],
    ignore: none,
  },
  {
    id: 'milestone',
    category: 'media',
    scope: 'client',
    mood: 'good',
    weight: 2,
    cooldown: 2,
    followUpOnly: true,
    relevance: () => 1,
    setup: (c) => {
      c.params.amount = scaled(c, 6_000);
    },
    choices: [
      { cost: (c) => Number(c.params.amount), preview: [['rep', 1], ['sat', 1]], outcome: () => ({ effects: fx(['rep', 3], ['sat', 6], ['morale', 5]) }) },
      { preview: [['sat', 1]], outcome: () => ({ effects: fx(['rep', 1], ['sat', 3]) }) },
      { preview: [['morale', 1]], outcome: (c) => ({ effects: pers(c).media < 40 ? fx(['sat', 4], ['morale', 3]) : fx(['sat', -1]) }) },
    ],
    ignore: () => ({ effects: fx(['sat', -2]) }),
  },
  {
    id: 'parentCall',
    category: 'client',
    scope: 'client',
    mood: 'mixed',
    weight: 0.8,
    cooldown: 12,
    relevance: (c) => (isClient(c) && c.p!.age <= 20 ? 1.2 : 0),
    setup: (c) => {
      c.params.amount = scaled(c, 2_000);
    },
    choices: [
      { cost: (c) => Number(c.params.amount), preview: [['sat', 1]], outcome: () => ({ effects: fx(['sat', 8], ['morale', 3]) }) },
      {
        chance: () => 0.6,
        preview: [['sat', 1], ['sat', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['sat', 4]) : fx(['sat', -3]) }),
      },
      {
        preview: [['morale', 1], ['sat', -1]],
        outcome: (c) => ({ effects: pers(c).professionalism > 60 ? fx(['sat', 2], ['morale', 3]) : fx(['sat', -6]) }),
      },
    ],
    ignore: () => ({ effects: fx(['sat', -5]) }),
  },
  {
    id: 'advisorScam',
    category: 'money',
    scope: 'client',
    mood: 'bad',
    weight: 0.7,
    cooldown: 20,
    relevance: (c) => (isClient(c) && pers(c).greed >= 55 && salaryNow(c) >= 1_000_000 ? 1 + (pers(c).greed - 55) / 30 : 0),
    setup: (c) => {
      c.params.amount = scaled(c, 4_000);
    },
    choices: [
      {
        chance: (c) => chance(1 - pers(c).greed / 140),
        preview: [['sat', 1], ['sat', -1]],
        outcome: (_c, ok) => (ok ? { effects: fx(['sat', 3]) } : { effects: fx(['sat', -4]), followUp: { templateId: 'scamFallout', inWeeks: 6 } }),
      },
      { cost: (c) => Number(c.params.amount), preview: [['sat', 1], ['rep', 1]], outcome: () => ({ effects: fx(['sat', 6], ['rep', 1]) }) },
      {
        preview: [['sat', -1]],
        outcome: (c) => (c.rng.chance(0.6) ? { effects: [], followUp: { templateId: 'scamFallout', inWeeks: 6 } } : { effects: [] }),
      },
    ],
    ignore: (c) => (c.rng.chance(0.6) ? { effects: [], followUp: { templateId: 'scamFallout', inWeeks: 6 } } : none()),
  },
  {
    id: 'scamFallout',
    category: 'money',
    scope: 'client',
    mood: 'bad',
    weight: 1,
    cooldown: 1,
    followUpOnly: true,
    relevance: () => 1,
    setup: (c) => {
      c.params.amount = scaled(c, 10_000);
    },
    choices: [
      { cost: (c) => Number(c.params.amount), preview: [['sat', 1]], outcome: () => ({ effects: fx(['sat', 6], ['morale', 4]) }) },
      { preview: [['sat', -1], ['morale', -1]], outcome: () => ({ effects: fx(['sat', -10], ['morale', -6]) }) },
      {
        chance: (c) => chance(0.3 + c.agency.reputation / 150),
        preview: [['sat', 1], ['cash', 1]],
        outcome: (c, ok) => ({ effects: ok ? fx(['sat', 8], ['cash', scaled(c, 8_000)]) : fx(['sat', -4]) }),
      },
    ],
    ignore: () => ({ effects: fx(['sat', -8], ['morale', -5]) }),
  },
  {
    id: 'holdout',
    category: 'gm',
    scope: 'client',
    mood: 'mixed',
    weight: 1.4,
    cooldown: 20,
    relevance: (c) => {
      const p = c.p!;
      if (!isClient(c) || p.level !== 'main' || !c.gm || !p.contract || week(c) > 3) return 0;
      if (pers(c).greed < 60 || contractEndSeason(p.contract) <= c.state.date.season) return 0;
      const fair = extensionSalary(c.state, p, 1);
      return salaryNow(c) < fair * 0.7 ? 2.5 : 0;
    },
    choices: [
      {
        chance: (c) => chance(0.25 + (1 - c.gm!.traits.frugality / 100) * 0.35 + gmRel(c) / 300),
        preview: [['sat', 1], ['gm', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['raise', 0.15], ['sat', 12], ['gm', -6]) : fx(['gm', -12], ['morale', -10], ['sat', 3]) }),
      },
      {
        chance: (c) => chance(pers(c).professionalism / 100 + 0.2),
        preview: [['gm', 1], ['sat', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['morale', 3], ['gm', 5]) : fx(['sat', -12]) }),
      },
      {
        chance: () => 0.5,
        preview: [['sat', 1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['raise', 0.05], ['sat', 5]) : fx(['sat', -3]) }),
      },
    ],
    ignore: () => ({ effects: fx(['sat', -6], ['gm', -2]) }),
  },
  {
    id: 'deadlineRumor',
    category: 'gm',
    scope: 'client',
    mood: 'mixed',
    weight: 1.6,
    cooldown: 4,
    relevance: (c) => {
      const p = c.p!;
      if (!isClient(c) || p.level !== 'main' || !p.clubId || week(c) < 19 || week(c) > 22) return 0;
      const club = c.state.clubs[p.clubId];
      return club.strategy === 'rebuild' && p.age >= 27 && p.ovr >= 70 ? 2.5 : 0;
    },
    choices: [
      {
        chance: () => 0.65,
        preview: [['sat', 1], ['morale', 1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['trade', 1], ['sat', 8], ['morale', 6]) : fx(['sat', -3]) }),
      },
      {
        preview: [['gm', 1], ['sat', -1]],
        outcome: (c) => ({ effects: fx(['gm', 4], ['sat', pers(c).ambition > 65 ? -5 : 4]) }),
      },
      { preview: [], outcome: none },
    ],
    ignore: none,
  },
  {
    id: 'teammateFeud',
    category: 'client',
    scope: 'client',
    mood: 'bad',
    weight: 0.6,
    cooldown: 12,
    relevance: (c) => (isClient(c) && c.p!.level === 'main' && inRegular(c) && pers(c).professionalism < 55 ? 1.2 : 0),
    choices: [
      {
        chance: (c) => chance(0.55 + pers(c).professionalism / 300),
        preview: [['morale', 1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['morale', 6], ['sat', 3]) : fx(['morale', -6]) }),
      },
      { preview: [['gm', 1], ['morale', -1]], outcome: () => ({ effects: fx(['gm', 2], ['morale', -4]) }) },
      {
        chance: () => 0.5,
        preview: [['sat', 1], ['gm', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['trade', 0], ['sat', 4]) : fx(['gm', -5]) }),
      },
    ],
    ignore: () => ({ effects: fx(['morale', -5]) }),
  },
  {
    id: 'fanFavorite',
    category: 'media',
    scope: 'client',
    mood: 'good',
    weight: 0.7,
    cooldown: 14,
    relevance: (c) => (isClient(c) && c.p!.level === 'main' && pers(c).media >= 50 ? 1 : 0),
    setup: (c) => {
      c.params.amount = scaled(c, 5_000);
    },
    choices: [
      { cost: (c) => Number(c.params.amount), preview: [['rep', 1], ['morale', 1]], outcome: () => ({ effects: fx(['rep', 3], ['sat', 4], ['morale', 5]) }) },
      { preview: [['morale', 1]], outcome: () => ({ effects: fx(['morale', 3], ['sat', 2]) }) },
      { preview: [], outcome: () => ({ effects: fx(['sat', -1]) }) },
    ],
    ignore: none,
  },
  // ---- Agency-level situations ------------------------------------------------
  {
    id: 'charityGala',
    category: 'agency',
    scope: 'agency',
    mood: 'good',
    weight: 0.5,
    cooldown: 26,
    relevance: (c) => (c.agency.clients.length ? 1 : 0),
    setup: (c) => {
      const star = c.agency.clients.map((id) => c.state.players[id]).filter(Boolean).sort((a, b) => b.ovr - a.ovr)[0];
      if (!star) return false;
      c.p = star;
      c.params.amount = scaled(c, 4_000);
      c.params.donation = scaled(c, 10_000);
    },
    choices: [
      { cost: (c) => Number(c.params.amount), preview: [['rep', 1], ['sat', 1]], outcome: () => ({ effects: fx(['rep', 2], ['sat', 5]) }) },
      { cost: (c) => Number(c.params.donation), preview: [['rep', 1]], outcome: () => ({ effects: fx(['rep', 3]) }) },
      { preview: [['rep', -1]], outcome: () => ({ effects: fx(['rep', -1]) }) },
    ],
    ignore: () => ({ effects: fx(['rep', -1]) }),
  },
  {
    id: 'journalistProfile',
    category: 'media',
    scope: 'agency',
    mood: 'mixed',
    weight: 0.4,
    cooldown: 30,
    relevance: () => 1,
    setup: (c) => {
      c.params.outlet = c.rng.pick(MEDIA_OUTLETS);
    },
    choices: [
      {
        chance: (c) => chance(0.5 + staffLevel(c, 'pr') * 0.1 + c.agency.reputation / 400),
        preview: [['rep', 1], ['rep', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['rep', 3]) : fx(['rep', -3]) }),
      },
      { preview: [['rep', 1]], outcome: () => ({ effects: fx(['rep', 1]) }) },
      { preview: [], outcome: none },
    ],
    ignore: none,
  },
  {
    id: 'rivalSmear',
    category: 'rival',
    scope: 'agency',
    mood: 'bad',
    weight: 0.45,
    cooldown: 26,
    relevance: (c) => (c.agency.reputation >= 15 ? 1 : 0.3),
    setup: (c) => {
      const rivals = Object.values(c.state.agencies).filter((a) => !a.isPlayer);
      c.rival = rivals[c.rng.weightedIndex(rivals.map((a) => a.reputation))];
      c.params.rival = c.rival.name;
      c.params.outlet = c.rng.pick(MEDIA_OUTLETS);
      c.params.amount = scaled(c, 12_000);
      c.params.settlement = scaled(c, 20_000);
    },
    choices: [
      {
        chance: (c) => chance(0.45 + c.agency.reputation / 300),
        preview: [['rep', 1], ['rep', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['rep', 3]) : fx(['rep', -4]) }),
      },
      { preview: [['rep', 1]], outcome: () => ({ effects: fx(['rep', 1]) }) },
      {
        cost: (c) => Number(c.params.amount),
        chance: (c) => chance(0.6 + staffLevel(c, 'lawyer') * 0.08),
        preview: [['cash', 1], ['rep', 1]],
        outcome: (c, ok) => ({ effects: ok ? fx(['rep', 3], ['cash', Number(c.params.settlement)]) : fx(['rep', -1]) }),
      },
    ],
    ignore: () => ({ effects: fx(['rep', -2]) }),
  },
  {
    id: 'hiddenGem',
    category: 'agency',
    scope: 'agency',
    mood: 'good',
    weight: 0.5,
    cooldown: 20,
    relevance: () => 1,
    setup: (c) => {
      const pool = Object.values(c.state.players).filter(
        (p) => (p.level === 'junior' || p.level === 'euro' || p.level === 'college') && !p.agencyId && p.age <= 19 && p.potential >= 70,
      );
      if (!pool.length) return false;
      c.p = c.rng.pick(pool);
      c.params.team = c.p.minorTeam ?? '';
      c.params.amount = scaled(c, 4_000);
      c.params.trip = scaled(c, 2_000);
    },
    choices: [
      { cost: (c) => Number(c.params.amount), preview: [['interest', -1]], outcome: () => ({ effects: fx(['interest', -3]) }) },
      {
        cost: (c) => Number(c.params.trip),
        chance: (c) => chance(0.4 + staffLevel(c, 'scout') * 0.12),
        preview: [['interest', -1]],
        outcome: (_c, ok) => ({ effects: ok ? fx(['interest', -2]) : [] }),
      },
      { preview: [], outcome: none },
    ],
    ignore: none,
  },
  {
    id: 'taxAudit',
    category: 'money',
    scope: 'agency',
    mood: 'bad',
    weight: 0.35,
    cooldown: 52,
    relevance: (c) => (c.agency.cash > 200_000 ? 1 : 0),
    setup: (c) => {
      c.params.amount = scaled(c, 10_000);
      c.params.fine = scaled(c, 40_000);
      c.params.settle = scaled(c, 25_000);
    },
    choices: [
      {
        cost: (c) => Number(c.params.amount),
        chance: (c) => chance(0.8 + staffLevel(c, 'finance') * 0.05),
        preview: [['cash', -1]],
        outcome: (c, ok) => ({ effects: ok ? [] : fx(['cash', -Number(c.params.fine) / 2]) }),
      },
      {
        chance: () => 0.5,
        preview: [['cash', -1], ['rep', -1]],
        outcome: (c, ok) => ({ effects: ok ? [] : fx(['cash', -Number(c.params.fine)], ['rep', -2]) }),
      },
      { preview: [['cash', -1]], outcome: (c) => ({ effects: fx(['cash', -Number(c.params.settle)]) }) },
    ],
    ignore: (c) => (c.rng.chance(0.5) ? none() : { effects: fx(['cash', -Number(c.params.fine)], ['rep', -2]) }),
  },
  {
    id: 'gmGolf',
    category: 'gm',
    scope: 'agency',
    mood: 'good',
    weight: 0.5,
    cooldown: 20,
    relevance: () => 1,
    setup: (c) => {
      // Prefer GMs of clubs where you have clients.
      const clubs = c.agency.clients.map((id) => c.state.players[id]?.clubId).filter((x): x is string => !!x);
      const clubId = clubs.length && c.rng.chance(0.7) ? c.rng.pick(clubs) : c.rng.pick(c.state.clubOrder);
      c.club = c.state.clubs[clubId];
      c.gm = c.state.gms[c.club.gmId];
      c.params.gm = `${c.gm.firstName} ${c.gm.lastName}`;
      c.params.club = clubName(c.state, clubId);
      c.params.amount = scaled(c, 3_000);
      c.params.gift = scaled(c, 1_000);
    },
    choices: [
      { cost: (c) => Number(c.params.amount), preview: [['gm', 1]], outcome: () => ({ effects: fx(['gm', 10]) }) },
      { cost: (c) => Number(c.params.gift), preview: [['gm', 1]], outcome: () => ({ effects: fx(['gm', 4]) }) },
      { preview: [['gm', -1]], outcome: () => ({ effects: fx(['gm', -3]) }) },
    ],
    ignore: () => ({ effects: fx(['gm', -2]) }),
  },
];

export const TEMPLATE_BY_ID: Record<string, StoryTemplate> = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));

/** Fill the standard params every story text can use. */
export function baseParams(c: StoryCtx): void {
  const p = c.p;
  if (p) {
    c.params.name = fullName(p);
    c.params.first = p.firstName;
    c.params.last = p.lastName;
    c.params.age = p.age;
    if (p.clubId) c.params.club ??= clubName(c.state, p.clubId);
  }
  if (c.gm) c.params.gm ??= `${c.gm.firstName} ${c.gm.lastName}`;
  c.params.agency = c.agency.name;
}
