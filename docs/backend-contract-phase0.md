# Phase 0 — Backend Contract

What the FinderFriend client now expects from the FastAPI backend after the
Phase 0 work. Every shape below is what the client actually sends/parses today;
the source of truth is `src/api/*.ts`.

## Conventions

- **Base URL:** `EXPO_PUBLIC_API_URL` (see `src/api/client.ts`).
- **Auth:** every endpoint here is behind `Authorization: Bearer <access_token>`.
  A `401` triggers one refresh via `POST /auth/refresh` then a single retry
  (already implemented client-side in `authedFetch`).
- **JSON field naming:** `snake_case` on the wire, `lat`/`lng` for coordinates.
- **IDs:** numeric on the backend; the client stringifies them.
- **Timestamps:** ISO 8601 strings (UTC), e.g. `2026-06-29T08:15:00Z`.
- **Errors:** standard FastAPI envelope. The client reads `detail` (string) or
  the validation array `detail: [{ msg, ... }]`. Use the right HTTP status
  (`401` unauth, `403` no permission, `404` not found, `422` validation).
- **Empty responses:** endpoints marked *(204)* may return `204 No Content`; the
  client passes `allowEmpty` and won't try to parse a body.

### Shared object: `UserRead` (referred to as `ApiUser`)

Already defined by `GET /users/me`; reused where the client needs a sender/friend.

```json
{
  "id": 12,
  "email": "demo@finder.app",
  "phone": null,
  "full_name": "Demo User",
  "is_active": true,
  "is_superuser": false,
  "password_reset_required": false,
  "last_login_at": "2026-06-29T08:00:00Z",
  "created_at": "2026-06-01T00:00:00Z",
  "updated_at": "2026-06-29T08:00:00Z"
}
```

---

## 1. SOS — `src/api/sos.ts`

The backend owns **delivery**: when an alert is raised it must fan out an FCM
push to the sender's recipients. The client only shows the sender a local
confirmation.

### Recipients / fan-out

The current friend model is a **mutual edge** with no per-relationship alert flag
(see `src/api/tracking.ts`). So for now:

> recipients = all mutual friends of the sender who have a registered device
> with a push token.

When per-relationship permissions land, narrow this to friends with
`can_receive_alerts = true`. `notified_count` = number of recipients actually
pushed.

### `POST /sos`

Raise an alert. Persist it, then fan out push (see §4 for the payload).

Request:
```json
{
  "lat": 10.7769,        // number, optional (may be null if no GPS fix)
  "lng": 106.7009,       // number, optional
  "battery_level": 64,   // integer 0–100, optional
  "message": "Need help" // string, optional
}
```

Response `200` — the created event plus how many were pushed:
```json
{
  "id": 901,
  "user_id": 12,
  "user": { "...": "UserRead of the sender" },
  "lat": 10.7769,
  "lng": 106.7009,
  "battery_level": 64,
  "message": "Need help",
  "status": "active",
  "triggered_at": "2026-06-29T08:15:00Z",
  "resolved_at": null,
  "notified_count": 3
}
```

### `GET /sos`

Events relevant to the caller: **their own** alerts **plus** alerts raised by
people they follow. Each item must embed the sender as `user` (the client drops
any row without it).

Response `200`: `ApiSosEvent[]` (same shape as above, `notified_count` optional).

### `POST /sos/{id}/resolve` *(204)*

Mark an active alert resolved. Sets `status = "resolved"`, `resolved_at = now`.
`404` if the id doesn't exist; `403` if the caller doesn't own it (decide policy).

---

## 2. Location — `src/api/location` (`src/api/locations.ts`)

### `POST /location` *(204)* — ingest one fix

Called by both the foreground watch and the **background task**. Expect frequent
calls (every ~15s foreground, ~30s / 50m background) per device.

Request:
```json
{
  "lat": 10.7769,        // number, required
  "lng": 106.7009,       // number, required
  "accuracy": 12.5,      // meters, optional
  "speed": 1.4,          // m/s, optional
  "heading": 90.0,       // degrees, optional
  "altitude": 8.0,       // meters, optional
  "battery_level": 64,   // integer 0–100, optional
  "source": "gps"        // "gps" | "wifi" | "cellular", optional
}
```

The user is taken from the bearer token. Respond `204` (or `200` with a body —
the client ignores it).

### `GET /location/{userId}/history?limit=1` — latest fix (already live)

Returns newest-first snapshots. Used to draw a friend's pin; respects whatever
sharing/permission rules the backend enforces (return `[]` or `403` when not
allowed — the client treats both as "no pin").

Response `200`: `ApiSnapshot[]`
```json
[
  {
    "user_id": 34,
    "lat": 10.78,
    "lng": 106.70,
    "accuracy": 10.0,
    "heading": null,
    "speed": null,
    "recorded_at": "2026-06-29T08:14:30Z"
  }
]
```

---

## 3. Devices — `src/api/devices.ts` (already live, included for push)

### `POST /devices`

Upsert one device row per install (keyed by `identifier`) and store its FCM token.

Request:
```json
{
  "identifier": "uuid-per-install",
  "platform": "android",     // "android" | "ios"
  "name": "Pixel 8",          // optional
  "fcm_token": "<native FCM registration token>"
}
```
Response `200`: `{ "id": 5, "name": "Pixel 8", "platform": "android", "identifier": "…", "has_push_token": true }`

### `DELETE /devices/{identifier}/push-token` *(204)*

Clear the token on logout so a signed-out device stops receiving pushes.

> The client obtains the **native FCM token** via `getDevicePushTokenAsync()`
> (not an Expo push token), so the backend must use **firebase-admin / FCM v1**
> to send — not Expo's push service.

---

## 4. FCM push payloads (what the client's handlers expect)

Handled in `src/hooks/usePushNotifications.ts`; channels created in
`src/lib/push.ts`. **All FCM `data` values must be strings.**

### SOS push (sent by `POST /sos` fan-out)

```jsonc
{
  "message": {
    "token": "<recipient device fcm_token>",
    "notification": {
      "title": "🆘 SOS — Demo User",
      "body": "Need help"          // or a default if message is empty
    },
    "android": {
      "priority": "high",
      "notification": { "channel_id": "sos" }   // MUST match SOS_CHANNEL_ID
    },
    "apns": {
      "payload": { "aps": { "sound": "default", "interruption-level": "time-sensitive" } }
    },
    "data": {
      "type": "sos",              // REQUIRED — routes the tap handler
      "userId": "12",             // sender id (string) — deep-links to person/{id}
      "sosId": "901"              // optional
    }
  }
}
```

- `data.type = "sos"` → foreground receipt refreshes the alerts feed; a tap
  deep-links to `person/{userId}` (or the Alerts tab if `userId` is absent).
- `channel_id` **must** be `"sos"` or Android won't use the high-importance
  (sound + heads-up + bypass-DND) channel the client created.

### Friend pushes (already partially handled)

```jsonc
{
  "data": { "type": "friend_invite" },   // tap → Followers screen
  // or
  "data": { "type": "friend_accept" }    // foreground → refresh following/followers
}
```

Include a `notification` block (title/body) so the OS shows it when the app is
backgrounded; use the `default` channel on Android.

---

## Build / config notes

- Push + background location only work on a **dev/standalone build** (not Expo
  Go), and Android FCM needs `google-services.json` matching package
  `com.anonymous.finderFriend`.
- The client already declares Android `ACCESS_BACKGROUND_LOCATION` +
  `FOREGROUND_SERVICE_LOCATION` and iOS `UIBackgroundModes: ["location"]`
  (`app.json`). No backend action — listed for awareness.

## Checklist for the API team

- [ ] `POST /sos` persists + fans out FCM (channel `sos`, `data.type="sos"`,
      `data.userId`) and returns `notified_count`.
- [ ] `GET /sos` returns own + followed events, each with embedded `user`.
- [ ] `POST /sos/{id}/resolve` resolves an active event.
- [ ] `POST /location` ingests a fix from the bearer user (handles high call
      volume from background uploads).
- [ ] FCM send path uses firebase-admin (native tokens), not Expo push.
