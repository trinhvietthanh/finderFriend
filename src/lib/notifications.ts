import Constants from 'expo-constants';
import { Platform } from 'react-native';
import i18next from 'i18next';

const isWeb = Platform.OS === 'web';

// expo-notifications removed Android push support from Expo Go in SDK 53.
// Lazy-require the module only when running in a real build (dev client / standalone).
const isExpoGo = Constants.executionEnvironment === 'storeClient';
const supportsNotifications = !isWeb && !(Platform.OS === 'android' && isExpoGo);

type NotificationsModule = typeof import('expo-notifications');
let N: NotificationsModule | null = null;

if (supportsNotifications) {
  try {
    N = require('expo-notifications') as NotificationsModule;
    N.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    N = null;
  }
}

/** The lazily-loaded expo-notifications module, or null when unsupported. */
export function getNotifications(): NotificationsModule | null {
  return N;
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!N) return false;
  const settings = await N.getPermissionsAsync();
  let granted = settings.granted;
  if (!granted) {
    const req = await N.requestPermissionsAsync();
    granted = req.granted;
  }
  return granted;
}

export async function notifySos(senderName: string, recipientCount: number): Promise<void> {
  if (!N) return;
  const granted = await ensureNotificationPermission();
  if (!granted) return;
  await N.scheduleNotificationAsync({
    content: {
      title: i18next.t('notify.sosTitle'),
      body: i18next.t('notify.sosBody', { name: senderName, count: recipientCount }),
      sound: true,
    },
    trigger: null,
  });
}
