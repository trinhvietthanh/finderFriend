# FinderFriend (MVP)

Ứng dụng theo dõi vị trí bằng QR, có sự đồng ý. Xây bằng **Expo SDK 56** + expo-router, React Query, Zustand.

> Phiên bản này chạy trên **lớp API mock** (in-memory + AsyncStorage) — không cần backend. Toàn bộ luồng UI demo được end-to-end. Code trong `src/api/*` có chữ ký khớp REST spec để sau này nối backend thật mà không phải sửa màn hình.

## Phạm vi MVP

Đăng nhập/đăng ký · Profile + cài đặt vị trí · Tạo QR mời theo dõi · Quét QR & đồng ý (có thể chỉnh quyền) · Dashboard người đang theo dõi · Bản đồ vị trí hiện tại · Thu hồi/tạm dừng quyền · SOS + push (local notification).

## Cấu trúc

- `app/` — màn hình (expo-router). Nhóm `(auth)` chưa đăng nhập, `(app)` đã đăng nhập.
- `src/api/` — lớp dữ liệu mock (auth, user, invites, tracking, locations, sos) + `mockDb.ts`.
- `src/hooks/` — React Query hooks bọc API.
- `src/store/` — `authStore`, `locationStore` (zustand).
- `src/lib/` — secureStore, qr token, geo, notifications.
- `src/components/`, `src/theme.ts` — UI dùng chung.

## Thiết lập

1. `cp .env.example .env` rồi điền API URL.
2. `npm install`

## Chạy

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
4. Chi tiết người → xem thông tin vị trí.
5. Profile → "Ai đang theo dõi tôi" → **Thu hồi** → biến mất khỏi danh sách.
6. Nút **SOS** → nhận local notification + sự kiện trong tab Cảnh báo.

## Reset dữ liệu mock

Gọi `resetDb()` từ `src/api/mockDb.ts` (xoá AsyncStorage và seed lại).

## Phase 0 — kiểm thử 2 thiết bị (real build)

SOS fan-out, push nhận, và vị trí nền **chỉ chạy trên dev/standalone build thật**
(không phải Expo Go) và cần backend bật endpoint `POST /sos`, `GET /sos`,
`POST /sos/{id}/resolve`, `POST /location`. Cần 2 thiết bị đã kết bạn (A, B).

- [ ] **SOS đến đúng người:** A bấm SOS → B nhận **push** (kênh SOS, có âm
      thanh) trong vài giây, kể cả khi app của B chạy nền.
- [ ] **Tap push SOS:** B chạm vào thông báo → mở thẳng tab Cảnh báo (hoặc
      trang người gửi nếu backend kèm `userId`).
- [ ] **Vị trí nền:** khoá máy A, di chuyển ~100m → pin của A trên bản đồ B cập
      nhật trong khoảng `updateIntervalSeconds`. Android hiện thông báo
      foreground-service "đang chia sẻ vị trí".
- [ ] **Từ chối quyền không im lặng:** từ chối quyền vị trí → bấm nút định tâm
      hiện cảnh báo hướng dẫn vào Cài đặt; từ chối quyền nền → app vẫn chạy
      foreground bình thường.
- [ ] **Đăng xuất dọn dẹp:** A đăng xuất → dừng cập nhật vị trí nền và xoá FCM
      token (A không còn nhận push / báo vị trí).
