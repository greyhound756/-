import { en, type StringKey } from './en';

type Dict = Record<StringKey, string>;
const languages: Record<string, Dict> = { en };
let current: Dict = en;

export function setLanguage(code: string): void {
  current = languages[code] ?? en;
}

const lookup = (key: string): string | undefined => (current as Record<string, string>)[key] ?? (en as Record<string, string>)[key];

export type Params = Record<string, string | number>;

/** Translate a key. Unknown keys are returned as-is so engine-provided keys never crash the UI. */
export function t(key: StringKey | string, params?: Params): string {
  // `{count}` of 1 picks the `<key>_one` variant when one exists.
  if (params?.count === 1 && lookup(`${key}_one`) != null) key = `${key}_one`;
  const template = lookup(key) ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => {
    const v = params[k];
    if (v == null) return m;
    // Params that are themselves keys (e.g. injury names) get translated too.
    return typeof v === 'string' && (en as Record<string, string>)[v] ? t(v) : String(v);
  });
}

export type { StringKey };
