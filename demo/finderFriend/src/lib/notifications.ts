import * as Notifications from 'expo-notifications';
import i18next from 'i18next';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let configured = false;

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!configured) {
    configured = true;
  }
  const settings = await Notifications.getPermissionsAsync();
  let granted = settings.granted;
  if (!granted) {
    const req = await Notifications.requestPermissionsAsync();
    granted = req.granted;
  }
  return granted;
}

/**
 * Simulate a push to SOS recipients with an immediate local notification.
 * A real backend would deliver this via FCM/APNs to each recipient device.
 */
export async function notifySos(senderName: string, recipientCount: number): Promise<void> {
  const granted = await ensureNotificationPermission();
  if (!granted) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: i18next.t('notify.sosTitle'),
      body: i18next.t('notify.sosBody', { name: senderName, count: recipientCount }),
      sound: true,
    },
    trigger: null, // fire immediately
  });
}
