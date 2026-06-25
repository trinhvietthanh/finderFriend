import * as Location from 'expo-location';
import { create } from 'zustand';

import { postCurrentLocation } from '@/src/api/locations';

interface Coords {
  latitude: number;
  longitude: number;
}

interface LocationState {
  permission: 'unknown' | 'granted' | 'denied';
  current: Coords | null;
  watching: boolean;
  requestAndStart: () => Promise<void>;
  stop: () => void;
}

let subscription: Location.LocationSubscription | null = null;

export const useLocationStore = create<LocationState>((set, get) => ({
  permission: 'unknown',
  current: null,
  watching: false,

  requestAndStart: async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      set({ permission: 'denied' });
      return;
    }
    set({ permission: 'granted' });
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
        // Push to the backend (mock) so followers can see us.
        void postCurrentLocation({
          ...coords,
          accuracyMeters: pos.coords.accuracy ?? undefined,
          speedMps: pos.coords.speed ?? undefined,
          headingDegrees: pos.coords.heading ?? undefined,
          altitudeMeters: pos.coords.altitude ?? undefined,
        }).catch(() => {});
      }
    );
  },

  stop: () => {
    subscription?.remove();
    subscription = null;
    set({ watching: false });
  },
}));
