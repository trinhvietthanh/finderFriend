# FinderFriend (MVP)

Ứng dụng theo dõi vị trí bằng QR, có sự đồng ý. Xây bằng **Expo SDK 56** + expo-router, Mapbox, React Query, Zustand.

> Phiên bản này chạy trên **lớp API mock** (in-memory + AsyncStorage) — không cần backend. Toàn bộ luồng UI demo được end-to-end. Code trong `src/api/*` có chữ ký khớp REST spec để sau này nối backend thật mà không phải sửa màn hình.

## Phạm vi MVP

Đăng nhập/đăng ký · Profile + cài đặt vị trí · Tạo QR mời theo dõi · Quét QR & đồng ý (có thể chỉnh quyền) · Dashboard người đang theo dõi · Bản đồ vị trí hiện tại · Thu hồi/tạm dừng quyền · SOS + push (local notification).

## Cấu trúc

- `app/` — màn hình (expo-router). Nhóm `(auth)` chưa đăng nhập, `(app)` đã đăng nhập.
- `src/api/` — lớp dữ liệu mock (auth, user, invites, tracking, locations, sos) + `mockDb.ts`.
- `src/hooks/` — React Query hooks bọc API.
- `src/store/` — `authStore`, `locationStore` (zustand).
- `src/lib/` — secureStore, qr token, geo, mapbox, notifications.
- `src/components/`, `src/theme.ts` — UI dùng chung.

## Thiết lập

1. `cp .env.example .env` rồi điền token Mapbox:
   - `RNMAPBOX_MAPS_DOWNLOAD_TOKEN` (secret, build-time)
   - `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` (public, runtime — để hiện bản đồ)
   - Thiếu token runtime thì các màn bản đồ hiện thông báo nhắc cấu hình; phần còn lại vẫn chạy.
2. `npm install`

## Chạy

`@rnmapbox/maps` **không chạy trên Expo Go** → cần dev build:

```bash
npx expo run:android   # cần Android emulator/thiết bị
```

Kiểm tra type: `npx tsc --noEmit`

## Tài khoản demo

`demo@finder.app` / `123456` — đã seed sẵn vài người đang theo dõi và 1 người theo dõi bạn.

## Luồng demo

1. Đăng nhập → Dashboard có data seed.
2. Tab QR → **Tạo QR** (chọn quyền/thời hạn) → hiện mã.
3. **Quét QR** mã vừa tạo (hoặc mở deep link `finderfriend://tracking-invite?token=...`) → màn đồng ý → **Đồng ý** → người mới xuất hiện trong "Đang theo dõi".
4. Tab Bản đồ / chi tiết người → xem marker vị trí.
5. Profile → "Ai đang theo dõi tôi" → **Thu hồi** → biến mất khỏi danh sách.
6. Nút **SOS** → nhận local notification + sự kiện trong tab Cảnh báo.

## Reset dữ liệu mock

Gọi `resetDb()` từ `src/api/mockDb.ts` (xoá AsyncStorage và seed lại).
