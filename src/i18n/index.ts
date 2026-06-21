import AsyncStorage from '@react-native-async-storage/async-storage';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import vi from './locales/vi.json';

export const SUPPORTED_LANGUAGES = ['vi', 'en'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: SupportedLanguage = 'vi';

export const LANG_OVERRIDE_KEY = 'lang_override';

/** Pick the best supported language from the device locale list. */
export function pickDeviceLanguage(): SupportedLanguage {
  try {
    // Lazy import so this file stays side-effect-free at module parse time.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getLocales } = require('expo-localization');
    const locales = getLocales() as Array<{ languageCode?: string; languageTag?: string }>;
    for (const loc of locales) {
      const code = (loc.languageTag ?? loc.languageCode ?? '').toLowerCase();
      if (code.startsWith('en')) return 'en';
      if (code.startsWith('vi')) return 'vi';
    }
  } catch {
    // expo-localization not ready on bare RN — fall through to default.
  }
  return DEFAULT_LANGUAGE;
}

/**
 * Resolved initial language: storage override → device locale → default.
 * Synchronous so the first render uses the right language without a flash.
 */
function initialLanguage(): SupportedLanguage {
  // AsyncStorage is async, so we can't read it synchronously here.
  // The async applyStoredOverride() below closes the gap on cold start.
  return pickDeviceLanguage();
}

void i18next.use(initReactI18next).init({
  resources: {
    vi: { translation: vi },
    en: { translation: en },
  },
  lng: initialLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  interpolation: {
    // React already escapes; no need for i18next's escaping on RN.
    escapeValue: false,
  },
  returnObjects: false,
});

/**
 * On cold start, apply the persisted user override (if any) once AsyncStorage
 * resolves. Components re-render automatically via react-i18next subscriptions.
 */
export async function applyStoredLanguageOverride(): Promise<void> {
  try {
    const stored = await AsyncStorage.getItem(LANG_OVERRIDE_KEY);
    if (stored === 'vi' || stored === 'en') {
      await i18next.changeLanguage(stored);
    }
  } catch {
    // Storage read failed — keep device locale.
  }
}

export function resolveLanguage(override: 'vi' | 'en' | null | undefined): SupportedLanguage {
  return override ?? pickDeviceLanguage();
}

export async function persistLanguageOverride(lang: 'vi' | 'en' | null): Promise<void> {
  try {
    if (lang === null) {
      await AsyncStorage.removeItem(LANG_OVERRIDE_KEY);
    } else {
      await AsyncStorage.setItem(LANG_OVERRIDE_KEY, lang);
    }
  } catch {
    // Persisting the override is best-effort.
  }
}

void applyStoredLanguageOverride();

export default i18next;
