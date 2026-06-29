// Device registration — backed by the FastAPI `devices` module.
//   POST   /devices                          → register/refresh FCM token
//   DELETE /devices/{identifier}/push-token   → clear token (on logout)

import { authedFetch } from './client';

export interface RegisterDeviceInput {
  identifier: string;
  platform: string;
  fcmToken: string;
  name?: string;
}

interface ApiDevice {
  id: number;
  name: string | null;
  platform: string | null;
  identifier: string;
  has_push_token: boolean;
}

// POST /devices
export async function registerDevice(input: RegisterDeviceInput): Promise<void> {
  await authedFetch<ApiDevice>('/devices', {
    method: 'POST',
    body: {
      identifier: input.identifier,
      platform: input.platform,
      name: input.name,
      fcm_token: input.fcmToken,
    },
  });
}

// DELETE /devices/{identifier}/push-token
export async function clearDevicePushToken(identifier: string): Promise<void> {
  await authedFetch<void>(`/devices/${encodeURIComponent(identifier)}/push-token`, {
    method: 'DELETE',
    allowEmpty: true,
  });
}
