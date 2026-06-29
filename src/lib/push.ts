// Push notifications (FCM) helper.
//
// The backend (firebase-admin) targets the device's *native FCM registration
// token*, which expo-notifications exposes via getDevicePushTokenAsync(). We
// obtain it here, after permission, and register it with the API.
//
// Requirements for Android FCM to work:
//   - a real dev/standalone build (NOT Expo Go)
//   - google-services.json at the project root + android.googleServicesFile in
//     app.json (matching the package com.anonymous.finderFriend)

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import { getNotifications } from './notifications';

const DEVICE_ID_KEY = 'finderfriend.device.id';

/** Android channel for SOS pushes — MAX importance, breaks through DND. */
export const SOS_CHANNEL_ID = 'sos';

/** A stable per-install identifier so the backend upserts one Device row. */
export async function getDeviceIdentifier(): Promise<string> {
  let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = Crypto.randomUUID();
    await AsyncStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export interface DevicePushToken {
  token: string;
  platform: string;
}

/**
 * Ensure permission, create the Android channel, and return the native FCM/APNs
 * push token. Returns null if notifications are unsupported, denied, or FCM is
 * not configured (e.g. missing google-services.json).
 */
export async function getDevicePushToken(): Promise<DevicePushToken | null> {
  const N = getNotifications();
  if (!N) return null;

  const settings = await N.getPermissionsAsync();
  let granted = settings.granted;
  if (!granted) {
    const req = await N.requestPermissionsAsync();
    granted = req.granted;
  }
  if (!granted) return null;

  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('default', {
      name: 'Mặc định',
      importance: N.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#7B61FF',
    });
    // SOS gets its own MAX-importance channel so alerts break through with sound
    // and a heads-up banner. The backend must send SOS pushes with
    // `android.notification.channel_id = SOS_CHANNEL_ID`.
    await N.setNotificationChannelAsync(SOS_CHANNEL_ID, {
      name: 'SOS',
      importance: N.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400],
      lightColor: '#FF3B30',
      sound: 'default',
      bypassDnd: true,
    });
  }

  try {
    const devicePushToken = await N.getDevicePushTokenAsync();
    if (!devicePushToken?.data) return null;
    return { token: String(devicePushToken.data), platform: Platform.OS };
  } catch {
    // FCM/APNs not configured for this build.
    return null;
  }
}
