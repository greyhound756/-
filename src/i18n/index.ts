import { en, type StringKey } from './en';

type Dict = Record<StringKey, string>;
const languages: Record<string, Dict> = { en };
let current: Dict = en;

export function setLanguage(code: string): void {
  current = languages[code] ?? en;
}

export type Params = Record<string, string | number>;

/** Translate a key. Unknown keys are returned as-is so engine-provided keys never crash the UI. */
export function t(key: StringKey | string, params?: Params): string {
  const template = (current as Record<string, string>)[key] ?? (en as Record<string, string>)[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => {
    const v = params[k];
    if (v == null) return m;
    // Params that are themselves keys (e.g. injury names) get translated too.
    return typeof v === 'string' && (en as Record<string, string>)[v] ? t(v) : String(v);
  });
}

export type { StringKey };
