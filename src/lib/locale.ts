/** Single place for language, direction and currency. A future Arabic build changes only this + locales/. */
export const locale = {
  lang: 'en',
  intl: 'en-US',
  dir: 'ltr' as 'ltr' | 'rtl',
  currency: 'USD',
}
export type Locale = typeof locale

export function applyLocaleToDocument(l: Locale = locale) {
  document.documentElement.lang = l.lang
  document.documentElement.dir = l.dir
}
