import * as Location from 'expo-location';
import { create } from 'zustand';

import { postCurrentLocation } from '@/src/api/locations';
import { startBackgroundLocation, stopBackgroundLocation } from '@/src/lib/locationTask';

interface Coords {
  latitude: number;
  longitude: number;
}

interface LocationState {
  permission: 'unknown' | 'granted' | 'denied';
  /** Whether background updates are running (best-effort; false in Expo Go). */
  background: boolean;
  current: Coords | null;
  watching: boolean;
  /** Prompt for foreground permission, then start the watch. (Onboarding step 1.) */
  requestAndStart: () => Promise<void>;
  /** Prompt for the separate background permission and start bg updates. (Onboarding step 2.) */
  requestBackground: () => Promise<boolean>;
  /** Start the watch only if permission is already granted — never prompts. (Cold start.) */
  startIfPermitted: () => Promise<void>;
  stop: () => void;
}

let subscription: Location.LocationSubscription | null = null;

export const useLocationStore = create<LocationState>((set, get) => {
  // Start the foreground watch. Assumes foreground permission is granted;
  // idempotent via the `watching` flag. Shared by requestAndStart + startIfPermitted.
  const beginForegroundWatch = async () => {
    if (get().watching) return;
    set({ watching: true });

    // Grab an immediate fix so the marker/camera appear without waiting for the
    // first watch callback.
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      set({ current: coords });
      void postCurrentLocation({ ...coords, accuracyMeters: pos.coords.accuracy ?? undefined }).catch(() => {});
    } catch {
      // No instant fix available — the watch below will deliver one shortly.
    }

    subscription = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.Balanced, timeInterval: 15_000, distanceInterval: 25 },
      (pos) => {
        const coords = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        set({ current: coords });
        // Push to the backend so followers can see us.
        void postCurrentLocation({
          ...coords,
          accuracyMeters: pos.coords.accuracy ?? undefined,
          speedMps: pos.coords.speed ?? undefined,
          headingDegrees: pos.coords.heading ?? undefined,
          altitudeMeters: pos.coords.altitude ?? undefined,
        }).catch(() => {});
      }
    );
  };

  return {
    permission: 'unknown',
    background: false,
    current: null,
    watching: false,

    requestAndStart: async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        set({ permission: 'denied' });
        return;
      }
      set({ permission: 'granted' });
      await beginForegroundWatch();
      // Background is requested separately (onboarding step 2 / requestBackground).
    },

    requestBackground: async () => {
      // Prompts for the "Allow all the time" permission and starts bg updates.
      // No-op (returns false) in Expo Go or if denied.
      const on = await startBackgroundLocation().catch(() => false);
      set({ background: on });
      return on;
    },

    startIfPermitted: async () => {
      // Resume tracking for an already-onboarded user without ever prompting.
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') return;
      set({ permission: 'granted' });
      await beginForegroundWatch();

      // Resume background too, but only if it's already granted (no prompt).
      const bg = await Location.getBackgroundPermissionsAsync().catch(() => ({ granted: false }));
      if (bg.granted) {
        const on = await startBackgroundLocation().catch(() => false);
        set({ background: on });
      }
    },

    stop: () => {
      subscription?.remove();
      subscription = null;
      void stopBackgroundLocation();
      set({ watching: false, background: false });
    },
  };
});
