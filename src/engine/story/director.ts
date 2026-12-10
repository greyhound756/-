// The story director: an "AI storyteller" that watches the world every week and decides
// which situation would be most interesting right now. It weighs how well each template
// fits each client (form, contract, personality, injuries, age...), keeps a tension
// curve so bad news is followed by opportunities, and schedules follow-ups so stories
// have consequences that come back later.

import { STORY } from '../config/story';
import { addInbox } from '../messages';
import { Rng } from '../rng';
import type { GameState, Player, StoryEvent, StoryResolution } from '../types';
import { newId } from '../util';
import { applyEffects, playerAgency } from './effects';
import { absWeek, baseParams, TEMPLATE_BY_ID, TEMPLATES, type Outcome, type StoryCtx, type StoryTemplate } from './templates';

const CAREER_MILESTONES = [100, 200, 300, 400, 500, 750, 1000];

function careerPoints(p: Player): number {
  let s = 0;
  for (const l of p.stats) if (l.level === 'main' && l.skater) s += l.skater.g + l.skater.a + (l.playoffs && 'g' in l.playoffs ? l.playoffs.g + l.playoffs.a : 0);
  return s;
}

function ctxFor(state: GameState, rng: Rng, p?: Player): StoryCtx {
  const agency = playerAgency(state);
  const club = p?.clubId ? state.clubs[p.clubId] : undefined;
  const gm = club ? state.gms[club.gmId] : undefined;
  return { state, rng, agency, p, club, gm, params: {} };
}

export const pendingEvents = (state: GameState): StoryEvent[] => state.story.events.filter((e) => !e.resolved);

/** Build a story event from a template and context. Returns null if setup aborts. */
function createEvent(state: GameState, rng: Rng, tpl: StoryTemplate, c: StoryCtx): StoryEvent | null {
  if (tpl.setup && tpl.setup(c) === false) return null;
  baseParams(c);
  const now = absWeek(state);
  const ev: StoryEvent = {
    id: newId(state, 'e'),
    templateId: tpl.id,
    category: tpl.category,
    season: state.date.season,
    week: state.date.week,
    // +1: the event is created during the week being simulated, so the agent first sees it next week.
    expires: now + STORY.responseWeeks + 1,
    playerId: c.p?.id,
    clubId: c.club?.id ?? c.p?.clubId ?? undefined,
    gmId: c.gm?.id,
    rivalId: c.rival?.id,
    params: c.params,
    choices: tpl.choices.map((ch, i) => ({
      key: `story.${tpl.id}.c${i}`,
      cost: ch.cost ? ch.cost(c) : 0,
      chance: ch.chance ? Math.round(ch.chance(c) * 100) / 100 : null,
      preview: ch.preview.map(([kind, dir]) => ({ kind, dir })),
    })),
    defaultChoice: -1,
    resolved: null,
  };
  state.story.events.unshift(ev);
  state.story.cooldowns[tpl.id] = now + tpl.cooldown;
  if (c.p) state.story.playerCooldown[c.p.id] = now + STORY.playerCooldown;
  state.story.lastEventAt = now;
  addInbox(state, 'story', `story.${tpl.id}.title`, 'story.decisionNeeded', { ...c.params }, { playerId: c.p?.id, eventId: ev.id });
  return ev;
}

/** Re-create the template context for an existing event (for resolution). */
function ctxForEvent(state: GameState, rng: Rng, ev: StoryEvent): StoryCtx {
  const p = ev.playerId ? state.players[ev.playerId] : undefined;
  const c = ctxFor(state, rng, p);
  if (ev.gmId) c.gm = state.gms[ev.gmId];
  if (ev.clubId) c.club = state.clubs[ev.clubId];
  if (ev.rivalId) c.rival = state.agencies[ev.rivalId];
  c.params = ev.params;
  return c;
}

function finish(state: GameState, rng: Rng, ev: StoryEvent, tpl: StoryTemplate, choice: number, ok: boolean, out: Outcome, auto: boolean): StoryResolution {
  const effects = applyEffects(state, rng, ev, out.effects);
  if (out.followUp && ev.playerId) {
    state.story.scheduled.push({ templateId: out.followUp.templateId, at: absWeek(state) + out.followUp.inWeeks, playerId: ev.playerId, params: {} });
  }
  // Tension: negative swings raise it, wins calm things down.
  let score = 0;
  for (const e of effects) {
    if (e.kind === 'leave' || e.kind === 'injure') score -= 3;
    else if (e.kind === 'sat' || e.kind === 'rep' || e.kind === 'morale' || e.kind === 'gm') score += Math.sign(e.value);
    else if (e.kind === 'cash') score += Math.sign(e.value);
  }
  state.story.tension = Math.max(0, Math.min(100, state.story.tension + (score < 0 ? STORY.tensionBad : score > 0 ? STORY.tensionGood : 0)));
  const outcomeKey = choice < 0 ? `story.${tpl.id}.ignore` : `story.${tpl.id}.o${choice}${tpl.choices[choice].chance && !ok ? 'f' : ''}`;
  ev.resolved = { choice, success: ok, outcomeKey, effects, auto, season: state.date.season, week: state.date.week };
  // The decision request in the inbox now shows how it ended; unanswered ones stay unread.
  let updated = false;
  for (const m of state.inbox) {
    if (m.eventId !== ev.id) continue;
    m.read = !auto;
    m.bodyKey = outcomeKey;
    updated = true;
  }
  if (auto && !updated) addInbox(state, 'story', `story.${tpl.id}.title`, outcomeKey, { ...ev.params }, { playerId: ev.playerId, eventId: ev.id });
  trimResolved(state);
  return ev.resolved;
}

function trimResolved(state: GameState): void {
  let kept = 0;
  state.story.events = state.story.events.filter((e) => !e.resolved || kept++ < STORY.keepResolved);
}

export class StoryError extends Error {}

/** The agent picks a choice. Called from the UI. */
export function resolveStoryEvent(state: GameState, eventId: string, choice: number): StoryResolution {
  const ev = state.story.events.find((e) => e.id === eventId);
  if (!ev || ev.resolved) throw new StoryError('story.notPending');
  const tpl = TEMPLATE_BY_ID[ev.templateId];
  const view = ev.choices[choice];
  if (!tpl || !view) throw new StoryError('story.badChoice');
  const agency = playerAgency(state);
  if (view.cost > agency.cash) throw new StoryError('story.noCash');
  const rng = new Rng(state.rngState);
  const c = ctxForEvent(state, rng, ev);
  // Subject may have left (traded away from the agency, retired...): fall back to ignore.
  const subjectGone = ev.playerId && !state.players[ev.playerId];
  if (subjectGone) {
    const r = finish(state, rng, ev, tpl, -1, true, { effects: [] }, false);
    state.rngState = rng.state;
    return r;
  }
  const def = tpl.choices[choice];
  const ok = view.chance == null ? true : rng.chance(view.chance);
  const out = def.outcome(c, ok);
  if (view.cost) out.effects = [{ kind: 'cash', value: -view.cost }, ...out.effects];
  const r = finish(state, rng, ev, tpl, choice, ok, out, false);
  state.rngState = rng.state;
  return r;
}

function expireEvents(state: GameState, rng: Rng): void {
  const now = absWeek(state);
  for (const ev of pendingEvents(state)) {
    if (ev.expires > now) continue;
    const tpl = TEMPLATE_BY_ID[ev.templateId];
    const gone = ev.playerId && !state.players[ev.playerId];
    const out = !tpl || gone ? { effects: [] } : tpl.ignore(ctxForEvent(state, rng, ev));
    finish(state, rng, ev, tpl ?? TEMPLATES[0], -1, true, out, true);
  }
}

function trackMilestones(state: GameState): void {
  const agency = playerAgency(state);
  for (const id of agency.clients) {
    const p = state.players[id];
    if (!p || p.pos === 'G' || p.level !== 'main') continue;
    const key = `cp:${id}`;
    const now = careerPoints(p);
    const before = state.story.flags[key];
    state.story.flags[key] = now;
    if (before == null) continue;
    const hit = CAREER_MILESTONES.find((m) => before < m && now >= m);
    if (hit) state.story.scheduled.push({ templateId: 'milestone', at: absWeek(state), playerId: id, params: { milestone: hit } });
  }
}

function runScheduled(state: GameState, rng: Rng): number {
  const now = absWeek(state);
  let created = 0;
  const due = state.story.scheduled.filter((s) => s.at <= now);
  state.story.scheduled = state.story.scheduled.filter((s) => s.at > now);
  for (const s of due) {
    const tpl = TEMPLATE_BY_ID[s.templateId];
    const p = s.playerId ? state.players[s.playerId] : undefined;
    if (!tpl || (s.playerId && (!p || p.agencyId !== state.playerAgencyId))) continue;
    if (pendingEvents(state).length >= STORY.maxPending + 1) continue;
    const c = ctxFor(state, rng, p);
    Object.assign(c.params, s.params);
    if (createEvent(state, rng, tpl, c)) created++;
  }
  return created;
}

interface Candidate {
  tpl: StoryTemplate;
  p?: Player;
  w: number;
}

function moodFactor(state: GameState, tpl: StoryTemplate): number {
  const t = state.story.tension;
  const agency = playerAgency(state);
  let f = 1;
  if (tpl.mood === 'bad') f *= t > 60 ? 0.45 : t < 25 ? 1.5 : 1;
  if (tpl.mood === 'good') f *= t > 60 ? 1.7 : t < 25 ? 0.8 : 1;
  // The storyteller throws a lifeline when money is tight.
  if (agency.cash < 60_000 && tpl.category === 'money') f *= tpl.mood === 'good' ? 2.2 : 0.3;
  return f;
}

function pickNewEvent(state: GameState, rng: Rng): number {
  const now = absWeek(state);
  const quiet = now - state.story.lastEventAt;
  const p = Math.min(0.9, STORY.baseChancePerWeek + Math.max(0, quiet - 2) * STORY.quietWeekBonus);
  if (!rng.chance(p)) return 0;
  const agency = playerAgency(state);
  const clients = agency.clients.map((id) => state.players[id]).filter(Boolean);
  const cands: Candidate[] = [];
  for (const tpl of TEMPLATES) {
    if (tpl.followUpOnly) continue;
    if ((state.story.cooldowns[tpl.id] ?? 0) > now) continue;
    const mood = moodFactor(state, tpl);
    if (tpl.scope === 'agency') {
      const r = tpl.relevance(ctxFor(state, rng));
      if (r > 0) cands.push({ tpl, w: tpl.weight * r * mood });
      continue;
    }
    for (const cl of clients) {
      if ((state.story.playerCooldown[cl.id] ?? 0) > now) continue;
      if (pendingEvents(state).some((e) => e.playerId === cl.id)) continue;
      const r = tpl.relevance(ctxFor(state, rng, cl));
      if (r > 0) cands.push({ tpl, p: cl, w: tpl.weight * r * mood });
    }
  }
  if (!cands.length) return 0;
  const pick = cands[rng.weightedIndex(cands.map((c) => c.w))];
  return createEvent(state, rng, pick.tpl, ctxFor(state, rng, pick.p)) ? 1 : 0;
}

/** Record weekly points for clients (called with this week's per-player deltas). */
export function recordClientForm(state: GameState, deltas: Record<string, number>, gamesWeek: boolean): void {
  if (!gamesWeek) return;
  for (const id of playerAgency(state).clients) {
    const p = state.players[id];
    if (!p || p.level !== 'main' || p.injury) continue;
    const f = (state.story.form[id] ??= []);
    f.push(deltas[id] ?? 0);
    if (f.length > STORY.formWeeks) f.shift();
  }
  // Drop form for ex-clients.
  for (const id in state.story.form) if (state.players[id]?.agencyId !== state.playerAgencyId) delete state.story.form[id];
}

/** Weekly entry point. Returns the number of new situations needing a decision. */
export function runStoryWeek(state: GameState, rng: Rng): number {
  state.story.tension *= STORY.tensionDecay;
  if (playerAgency(state).cash < STORY.lowCash) state.story.tension = Math.min(100, state.story.tension + 3);
  expireEvents(state, rng);
  trackMilestones(state);
  let created = runScheduled(state, rng);
  if (pendingEvents(state).length < STORY.maxPending) created += pickNewEvent(state, rng);
  return created;
}
