// Background location task.
//
// Keeps a signed-in user's position fresh while the app is backgrounded or the
// screen is locked, so their friends don't go stale the moment they pocket the
// phone. The task is registered at module scope (a TaskManager requirement) and
// posts each fix to the backend via the same REST ingest the foreground watch
// uses.
//
// Requires a real dev/standalone build — TaskManager is unavailable in Expo Go.

import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import i18next from 'i18next';

import { postCurrentLocation } from '@/src/api/locations';

// expo-task-manager resolves its native module ('ExpoTaskManager') at import
// time and throws if the running build wasn't compiled with it. Load it lazily
// and guarded so a missing/incompatible native module only disables background
// location — it must never white-screen the whole app.
let TaskManager: typeof import('expo-task-manager') | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  TaskManager = require('expo-task-manager');
} catch {
  TaskManager = null;
}

export const BG_LOCATION_TASK = 'finderfriend.location.background';

interface LocationTaskData {
  locations: Location.LocationObject[];
}

// Registered once, at import time. Expo invokes this even when the JS app isn't
// foregrounded, so it must live at module scope rather than inside a component.
TaskManager?.defineTask<LocationTaskData>(BG_LOCATION_TASK, async ({ data, error }) => {
  if (error) return;
  const locations = data?.locations;
  if (!locations?.length) return;

  // Only the most recent fix matters for "where is my friend now".
  const latest = locations[locations.length - 1];

  let batteryLevel: number | undefined;
  try {
    const level = await Battery.getBatteryLevelAsync();
    if (level >= 0) batteryLevel = Math.round(level * 100);
  } catch {
    // battery info unavailable
  }

  try {
    await postCurrentLocation({
      latitude: latest.coords.latitude,
      longitude: latest.coords.longitude,
      accuracyMeters: latest.coords.accuracy ?? undefined,
      speedMps: latest.coords.speed ?? undefined,
      headingDegrees: latest.coords.heading ?? undefined,
      altitudeMeters: latest.coords.altitude ?? undefined,
      batteryLevel,
    });
  } catch {
    // Best-effort: a dropped fix shouldn't crash the task.
  }
});

/**
 * Start background location updates. Assumes foreground permission is already
 * granted; requests the (separate) background permission here. Returns true if
 * updates are running afterwards.
 */
export async function startBackgroundLocation(): Promise<boolean> {
  // TaskManager / background location only exist in a real build that compiled
  // the native module.
  if (!TaskManager) return false;
  if (!(await TaskManager.isAvailableAsync().catch(() => false))) return false;

  const { granted } = await Location.requestBackgroundPermissionsAsync();
  if (!granted) return false;

  const already = await Location.hasStartedLocationUpdatesAsync(BG_LOCATION_TASK).catch(
    () => false,
  );
  if (already) return true;

  await Location.startLocationUpdatesAsync(BG_LOCATION_TASK, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: 30_000,
    distanceInterval: 50,
    pausesUpdatesAutomatically: true,
    // Android requires a visible foreground-service notification while tracking.
    foregroundService: {
      notificationTitle: i18next.t('location.bgServiceTitle'),
      notificationBody: i18next.t('location.bgServiceBody'),
      notificationColor: '#7B61FF',
    },
  });
  return true;
}

/** Stop background updates if running (e.g. on logout). Safe to call anytime. */
export async function stopBackgroundLocation(): Promise<void> {
  if (!TaskManager) return;
  try {
    const started = await Location.hasStartedLocationUpdatesAsync(BG_LOCATION_TASK);
    if (started) await Location.stopLocationUpdatesAsync(BG_LOCATION_TASK);
  } catch {
    // not registered / unsupported — nothing to stop
  }
}
