import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { registerDevice } from '@/src/api/devices';
import { getNotifications } from '@/src/lib/notifications';
import { getDeviceIdentifier, getDevicePushToken } from '@/src/lib/push';

import { qk } from './index';

/**
 * Registers this device's FCM token with the backend (once, after auth) and
 * wires foreground + tap handlers for incoming pushes. Mount it inside the
 * authenticated layout so it only runs for signed-in users.
 */
export function usePushNotifications(): void {
  const router = useRouter();
  const qc = useQueryClient();

  // Register the FCM token with the backend.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const push = await getDevicePushToken();
      if (!push || cancelled) return;
      const identifier = await getDeviceIdentifier();
      try {
        await registerDevice({
          identifier,
          platform: push.platform,
          fcmToken: push.token,
        });
      } catch {
        // Best-effort: a failed registration shouldn't break the app.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Foreground + tap handlers.
  useEffect(() => {
    const N = getNotifications();
    if (!N) return;

    const onReceived = N.addNotificationReceivedListener((notification) => {
      // A push arrived while the app is foregrounded — refresh anything that
      // may have changed (e.g. a new friend connected, or an SOS was raised).
      const type = notification.request.content.data?.type;
      if (type === 'friend_accept' || type === 'friend_invite') {
        qc.invalidateQueries({ queryKey: qk.following });
        qc.invalidateQueries({ queryKey: qk.followers });
      } else if (type === 'sos') {
        qc.invalidateQueries({ queryKey: qk.sosEvents });
      }
    });

    const onResponse = N.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data;
      const type = data?.type;
      if (type === 'sos') {
        // Refresh the feed then jump straight to it; deep-link to the sender if
        // the backend included their id.
        qc.invalidateQueries({ queryKey: qk.sosEvents });
        const senderId = data?.userId ?? data?.user_id;
        if (senderId != null) {
          router.push(`/(app)/person/${senderId}`);
        } else {
          router.push('/(app)/(tabs)/alerts');
        }
      } else if (type === 'friend_invite') {
        router.push('/(app)/followers');
      } else {
        router.push('/(app)/(tabs)');
      }
    });

    return () => {
      onReceived.remove();
      onResponse.remove();
    };
  }, [router, qc]);
}
