import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const ONBOARDED_KEY = 'finderfriend.onboarded';

interface OnboardingState {
  /** null = still loading from storage; boolean = resolved. */
  seen: boolean | null;
  load: () => Promise<void>;
  markSeen: () => Promise<void>;
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  seen: null,

  load: async () => {
    try {
      const v = await AsyncStorage.getItem(ONBOARDED_KEY);
      set({ seen: v === '1' });
    } catch {
      // If storage is unavailable, treat as not onboarded (show priming once).
      set({ seen: false });
    }
  },

  markSeen: async () => {
    set({ seen: true });
    try {
      await AsyncStorage.setItem(ONBOARDED_KEY, '1');
    } catch {
      // best-effort; in-memory flag still prevents a re-show this session
    }
  },
}));
