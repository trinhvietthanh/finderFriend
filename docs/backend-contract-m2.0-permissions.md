# M2.0 — Relationship Permissions Contract

## Context
FinderFriend is consent-based: the QR flow ([app/(app)/qr/create.tsx](../app/(app)/qr/create.tsx))
already collects per-grant permissions and [followers.tsx](../app/(app)/followers.tsx)
displays + pauses them. The client has always modeled
`canViewCurrentLocation` / `canViewLocationHistory` / `canReceiveAlerts`
([types.ts](../src/api/types.ts)). The gap is the backend: friendship is a
**mutual edge** that ignores all of it, so every relationship is forced to "all
granted" and `updateRelationship` was a no-op.

M2.0 makes permissions **real and directional** so Phase 2 features (geofence,
history, low-battery) can scope their audience. This doc is the backend contract;
the client is already wired against it (see §Client status).

## Model
Friendship stays a mutual edge, but each direction carries the permissions the
**owner grants the other party** — i.e. what that friend may see/receive about
me. A friend entry returned to me describes *my* grants to them.

Per relationship (owner → friend):
| Field | Type | Default | Meaning |
|---|---|---|---|
| `status` | `"active" \| "paused"` | `active` | `paused` suspends all sharing to this friend without unfriending |
| `can_view_current_location` | bool | `true` | friend may fetch my latest position |
| `can_view_location_history` | bool | `false`* | friend may fetch my history trail |
| `can_receive_alerts` | bool | `true` | friend receives my SOS / geofence / low-battery pushes |

\* The QR UI defaults history **off**; honor whatever the invite/accept sends.

## Conventions
Same as [backend-contract-phase0.md](backend-contract-phase0.md): bearer auth,
`snake_case`, FastAPI `detail` errors, `204` for empty. **Endpoints are keyed by
the friend's user id** (consistent with the existing `DELETE /friends/{id}`), not
a separate relationship id — the client passes the friend user id to both PATCH
and DELETE.

---

## Endpoints

### `GET /friends`  *(changed)*
Return each friend **with the permissions I grant them**. Add the fields to the
existing user objects (the client reads them as optional and defaults missing
ones to granted/active, so a partial rollout is safe).

```json
[
  {
    "id": 34,
    "email": "...", "phone": null, "full_name": "Mai",
    "is_active": true, "is_superuser": false,
    "password_reset_required": false,
    "last_login_at": "...", "created_at": "...", "updated_at": "...",
    "status": "active",
    "can_view_current_location": true,
    "can_view_location_history": false,
    "can_receive_alerts": true
  }
]
```

### `PATCH /friends/{friendUserId}`  *(new)* — *(204)*
Update what this friend may see / their pause state. Body contains only the
changed fields:
```json
{
  "status": "paused",
  "can_view_current_location": true,
  "can_view_location_history": false,
  "can_receive_alerts": false
}
```
`404` if not a friend. Used by [followers.tsx](../app/(app)/followers.tsx)
pause/resume + (future) per-permission toggles.

### `DELETE /friends/{friendUserId}`  *(unchanged)*
Unfriend (revokes both directions).

### `POST /friends/invite-links`  *(extended body)*
The invite stores the permissions the creator grants whoever accepts:
```json
{
  "expires_in_minutes": 1440,
  "max_uses": 1,
  "permission_current_location": true,
  "permission_location_history": false,
  "permission_alerts": true,
  "location_precision": "exact",
  "share_duration_minutes": 1440
}
```

### `POST /friends/invite-links/{token}/accept`  *(extended body)*
Establish friendship with the invite's permissions, **narrowed** by any
overrides the accepter sends (a field present and `false` revokes that grant;
omitted/null = use the invite's value). Never broaden beyond the invite.
```json
{ "can_view_current_location": true, "can_view_location_history": false, "can_receive_alerts": true }
```

---

## Enforcement (the point of all this)
The backend must **enforce these server-side** — the client cannot be trusted:

- **Location reads** — `GET /location/{id}/history`:
  - if the owner hasn't granted `can_view_current_location` to the caller → `403`/empty for the latest fix;
  - if not granted `can_view_location_history` → `403`/empty for `limit > 1` (history). The client already treats `403`/empty as "no pin / no trail".
- **`paused`** — treat as all grants off until resumed.
- **Fan-out filtering** — SOS (`POST /sos`, see Phase 0), and the upcoming
  geofence (`data.type="geofence"`) and low-battery (`data.type="low_battery"`)
  pushes must only target friends with `can_receive_alerts = true` and
  `status = "active"`. `notified_count` reflects that filtered set.

## Client status (already implemented)
- [src/api/tracking.ts](../src/api/tracking.ts): reads the optional permission
  fields from `GET /friends` (defaults granted), and `updateRelationship` now
  does a real `PATCH /friends/{id}`.
- [src/api/invites.ts](../src/api/invites.ts): `createInvite` sends the grant
  permissions; `acceptInvite` sends the accepter's overrides.
- These are forward/backward compatible: extra request fields are ignored by an
  older backend, and missing response fields default to granted — so nothing
  breaks before the backend ships, and behavior tightens once it does.

## Checklist for the API team
- [ ] Add `status` + `can_view_*` / `can_receive_alerts` to the friendship row (per direction).
- [ ] `GET /friends` returns my grants per friend.
- [ ] `PATCH /friends/{id}` updates them; `404` when not a friend.
- [ ] Invite stores creator grants; accept applies them, narrowed by overrides (never broadened).
- [ ] Enforce on location reads (`403`/empty) and on all alert fan-out (filter by `can_receive_alerts` + `active`).
