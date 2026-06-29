import { create } from 'zustand';

import * as authApi from '@/src/api/auth';
import { clearDevicePushToken } from '@/src/api/devices';
import type { User } from '@/src/api/types';
import { stopBackgroundLocation } from '@/src/lib/locationTask';
import { getDeviceIdentifier } from '@/src/lib/push';
import { clearToken, getToken, saveToken } from '@/src/lib/secureStore';

type AuthStatus = 'loading' | 'authenticated' | 'guest';

interface AuthState {
  status: AuthStatus;
  user: User | null;
  token: string | null;
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (input: authApi.RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'loading',
  user: null,
  token: null,

  initialize: async () => {
    const token = await getToken();
    if (!token) {
      set({ status: 'guest', user: null, token: null });
      return;
    }
    try {
      const session = await authApi.getSession(token);
      if (session) {
        set({ status: 'authenticated', user: session.user, token: session.token });
      } else {
        await clearToken();
        set({ status: 'guest', user: null, token: null });
      }
    } catch {
      set({ status: 'guest', user: null, token: null });
    }
  },

  login: async (email, password) => {
    const session = await authApi.login({ email, password });
    await saveToken(session.token);
    set({ status: 'authenticated', user: session.user, token: session.token });
  },

  register: async (input) => {
    const session = await authApi.register(input);
    await saveToken(session.token);
    set({ status: 'authenticated', user: session.user, token: session.token });
  },

  logout: async () => {
    // Stop background location uplink so a logged-out device stops reporting.
    await stopBackgroundLocation();
    // Stop pushes to this device first (needs the still-valid access token).
    try {
      const identifier = await getDeviceIdentifier();
      await clearDevicePushToken(identifier);
    } catch {
      // best-effort
    }
    await authApi.logout();
    await clearToken();
    set({ status: 'guest', user: null, token: null });
  },

  setUser: (user) => set({ user }),
}));
