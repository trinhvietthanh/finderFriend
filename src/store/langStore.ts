import i18next from 'i18next';
import { create } from 'zustand';

import {
  persistLanguageOverride,
  resolveLanguage,
  type SupportedLanguage,
} from '@/src/i18n';

export type LangOverride = SupportedLanguage | null;

interface LangState {
  /** User's explicit choice (null = follow device locale). */
  override: LangOverride;
  /** Resolved language currently active in i18next. */
  resolved: SupportedLanguage;
  /** Set or clear the user override; updates i18next and persists. */
  setOverride: (lang: LangOverride) => Promise<void>;
}

export const useLangStore = create<LangState>((set) => ({
  override: null,
  resolved: (i18next.language as SupportedLanguage) ?? 'vi',
  setOverride: async (lang) => {
    await persistLanguageOverride(lang);
    const resolved = resolveLanguage(lang);
    await i18next.changeLanguage(resolved);
    set({ override: lang, resolved });
  },
}));
