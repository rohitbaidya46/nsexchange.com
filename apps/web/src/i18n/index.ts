import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import { getCookie, setCookie } from '@/lib/storage';

export type Lang = 'en' | 'hi';
const LANG_COOKIE = 'ns_lang';

/**
 * English ships in the main bundle; other languages (Hindi next) are loaded
 * on demand with `loadLanguage('hi')` so they don't slow the first paint.
 */
void i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: 'en',
  fallbackLng: 'en',
  supportedLngs: ['en', 'hi'],
  interpolation: { escapeValue: false },
  returnNull: false,
});

/** Switch language; the choice is remembered in a first-party cookie (no localStorage). */
export async function loadLanguage(lng: Lang) {
  if (lng !== 'en' && !i18n.hasResourceBundle(lng, 'translation')) {
    const mod = await import(`./locales/${lng}.json`);
    i18n.addResourceBundle(lng, 'translation', mod.default, true, true);
  }
  await i18n.changeLanguage(lng);
  document.documentElement.lang = lng;
  setCookie(LANG_COOKIE, lng, 365);
}

/** Restore a saved Hindi preference at startup (English needs no work). */
export function restoreLanguage() {
  if (getCookie(LANG_COOKIE) === 'hi') void loadLanguage('hi');
}

export default i18n;
