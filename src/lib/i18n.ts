import { en } from '@/locales/en'

export type Key = keyof typeof en
type Dict = Record<Key, string>

/** Tiny translator. Another language = another dictionary of the same keys, passed to setDictionary(). */
let dict: Dict = en
export const setDictionary = (d: Dict) => { dict = d }

export function t(key: Key, params?: Record<string, string | number>): string {
  const s = dict[key] ?? en[key] ?? key
  return params ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`)) : s
}
