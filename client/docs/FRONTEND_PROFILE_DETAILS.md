# Hồ sơ mở rộng và sở thích

Hoàn thành local 2026-11-03, branch `codex/frontend-profile-details` từ `440ce88`.
Backend validation ở `b7c3fd8`; frontend lưu commit riêng. Chưa push/merge/deploy.

## Cách dùng

Vào `/profile` → **Thông tin thêm → Chỉnh sửa thông tin thêm**. Form có học vấn,
công việc, tình trạng mối quan hệ và số điện thoại tùy chọn. Lưu chỉ gửi các field
đã thay đổi; Hủy trở về bản đã lưu. Trường chưa cung cấp hiển thị rõ trạng thái.

| Field | Giới hạn |
| --- | --- |
| Học vấn, công việc | 500 Unicode code points/mục |
| Tình trạng mối quan hệ | Text 50 ký tự, giữ được giá trị cũ, không ép enum |
| Số điện thoại | 20 ký tự, có chữ số; cho số, +, -, whitespace, () |
| Sở thích | Tối đa 10 mục, 1–40 Unicode code points/mục |

Nhập sở thích rồi nhấn **Thêm** hoặc Enter, gỡ bằng nút cạnh thẻ. Chuẩn hóa NFC,
trim/gộp whitespace và chặn trùng không phân biệt hoa/thường; không bỏ dấu tiếng
Việt. Ô đang nhập chưa được thêm có thông báo và khóa Lưu, tránh bỏ mất nội dung.
Để trống text sẽ gửi null, gỡ hết sở thích gửi `[]`. Số điện thoại chỉ nằm trong
response hồ sơ của mình; API xem profile người khác hiện không trả field này.
Giữ nguyên cơ chế privacy hiện có, task này không có giao diện đổi quyền riêng tư.

## Luồng dữ liệu

```text
MyProfilePage → ProfileDetailsPanel → draft RAM theo user
                         ↓ validate + diff changed fields
                profileDetailsService → useAuth/AuthProvider hiện tại
                         ↓
                PUT /api/v1/account/me/profile
                         ↓ xác nhận user_id + shape response
                patch đúng field trong session.profile
                         ↓
                hiển thị bản đã xác nhận / đóng form
```

- `profileDetailsValidation.js`: whitelist, Unicode/phone/interests, canonical diff.
  Chỉ validate field được gửi để dữ liệu legacy dài/trùng ở field khác không bị cắt
  hoặc cản một sửa đổi không liên quan. Khi đổi field legacy phải sửa về giới hạn.
- `profileDetailsDrafts.js`: giá trị/baseline/interestInput/editing/needsCheck trong
  RAM theo user, giữ qua navigation/temporary auth error, xóa khi logout/guest/login.
  Hủy không bỏ cờ ghi chưa rõ kết quả. Reload/đóng tab làm mất draft RAM.
- Tái sử dụng `profileStore.js` với mapper lỗi riêng: dedup cùng thao tác, chặn job
  xung đột, AbortController khi rời trang, giữ draft khi lỗi. 4xx/RETRY_REQUIRED có
  thể sửa và thử lại thủ công. Network/timeout/invalid response giữ needsCheck và
  cần GET xác nhận; **Tải bản đã lưu** bỏ draft theo thông báo. Không replay PUT.
- `session.js`: thêm updateProfile/reloadProfile; xác nhận account/user/generation
  và AbortSignal, chỉ patch field đã gửi. Profile revision riêng ngăn GET/refresh
  cũ ghi đè edit vừa xác nhận. Reload profile chỉ publish profile; basic user/media
  không bị DTO cũ thay lại. Basic user GET/PUT cũng không publish profile.
- `MyProfilePage.jsx` nối API từ AuthProvider đang hiển thị, khóa các form cơ bản/
  ảnh/thông tin thêm khi chỉnh sửa hoặc lưu xung đột. Email/username giữ ở card tài
  khoản riêng. `ProfileDetailsPanel.jsx` có label, lỗi cạnh field, focus khi mở/lưu/
  hủy, chips và responsive trong `profile-details.css`.

## Kiểm tra đã thực hiện

- Client **137/137 tests** (15 details tests mới), lint và production build pass.
- Backend **15/15 tests**: 4 details validator, 5 image, 6 refresh token pass.
- `npm.cmd run test:profile-details:integration`: API/Vite proxy/PostgreSQL thật,
  hai user tạm; trim/null/empty/Unicode/type/count/duplicates, partial/invalid không
  ghi dở, identity/role/privacy/basic/media isolation, phone không trả cho user khác.
  Service/session frontend cập nhật ngay, restore và clear/reload pass; cleanup scoped.
- Chạy lại auth/profile/profile-media integration đều pass; không đổi auth endpoint,
  schema, dependency hoặc media processing.
- In-app browser: fixture riêng, prefill, focus Học vấn, no-op Save khóa, Hủy giữ
  bản cũ/focus về nút chỉnh sửa, duplicate interests bị chặn, phone invalid giữ form/
  lỗi cạnh field; Enter thêm NFC interest, pending input + draft giữ qua route Bạn bè
  rồi quay lại; Lưu và reload vẫn đủ năm field. Desktop 1280×900 đã xem card đã lưu.
- Mobile 390×844: form một cột, page width 375 ≤ viewport 390, không tràn ngang;
  clear bốn text + gỡ cả ba interests, Lưu/reload vẫn null/[] và placeholders. Đã
  reset viewport, đăng xuất fixture, xác nhận DB đã clear và dọn đúng account/user/
  profile/token của browser test. Dữ liệu demo có sẵn không chỉnh sửa.
- Lỗi mạng/timeout/race được mô phỏng trong unit tests; chưa cắt mạng thật trong
  browser. Screenshot ngoài repo: `profile-details-desktop.png`,
  `profile-details-mobile.png` trong workspace visualizations của chat.

## Giới hạn và bước tiếp theo

Không có autosave, ETag/version hoặc realtime giữa tab/thiết bị; field được sửa
đồng thời dùng giá trị commit cuối. Draft mất khi reload. Tài khoản legacy thiếu
row UserProfile hiển thị chưa có hồ sơ và khóa edit; PUT API hiện trả 404, không tự
tạo row/backfill. Sở thích ở đây là dữ liệu hồ sơ, chưa nối AI matching.
Task kế tiếp đề xuất: đối chiếu API và lên plan giao diện bạn bè/lời mời kết bạn.

Backend contract: [PROFILE_DETAILS_API.md](../../docs/backend_docs/PROFILE_DETAILS_API.md).
Trạng thái chung: [PROJECT_STATUS.md](../../PROJECT_STATUS.md).
