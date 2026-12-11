import type { GameState, InboxKind, Id, NewsItem } from './types';
import { newId } from './util';

const MAX_INBOX = 120;
const MAX_NEWS = 200;

export function addInbox(
  state: GameState,
  kind: InboxKind,
  titleKey: string,
  bodyKey: string,
  params: Record<string, string | number> = {},
  refs: { playerId?: Id; clubId?: Id; eventId?: Id; negotiationId?: Id } = {},
): void {
  state.inbox.unshift({
    id: newId(state, 'm'),
    season: state.date.season,
    week: state.date.week,
    kind,
    titleKey,
    bodyKey,
    params,
    read: false,
    ...refs,
  });
  if (state.inbox.length > MAX_INBOX) state.inbox.length = MAX_INBOX;
}

export function addNews(
  state: GameState,
  key: string,
  params: NewsItem['params'] = {},
  refs: { playerId?: Id; clubId?: Id } = {},
): void {
  state.news.unshift({ id: newId(state, 'n'), season: state.date.season, week: state.date.week, key, params, ...refs });
  if (state.news.length > MAX_NEWS) state.news.length = MAX_NEWS;
}
