# Chỉnh sửa hồ sơ cơ bản

Hoàn thành local 2026-11-03, branch `codex/frontend-profile-edit` từ `e63f20d`.
Backend validation riêng ở `abaf087`; chưa push hoặc merge.

## Phạm vi và sử dụng

Vào `/profile` → **Chỉnh sửa hồ sơ**. Form điền sẵn sáu trường: họ tên, giới thiệu,
nơi sống, website, ngày sinh, giới tính. Email/username chỉ đọc; avatar, ảnh bìa,
học vấn/sở thích và privacy chưa có editor trong task này.
Avatar/ảnh bìa đã được bổ sung ở mốc sau: [FRONTEND_PROFILE_MEDIA.md](FRONTEND_PROFILE_MEDIA.md).

- Họ tên sau trim 2–100 Unicode code points, bio tối đa 500, nơi sống 255.
- Website tối đa 255, HTTP(S) có protocol và không chứa credentials. Backend kiểm
  tra host đầy đủ; lỗi backend hiện cạnh trường và giữ draft.
- Ngày sinh thực, đúng YYYY-MM-DD, năm 0001–9999, không sau ngày UTC hiện tại.
- Trường tùy chọn rỗng được gửi `null` để xóa. Chỉ gửi field có giá trị đã chuẩn hóa
  khác baseline; backend giữ nguyên các field bị bỏ qua. Không tự thêm/sửa ID,
  email, role, avatar hoặc thông tin account.
- Lưu chỉ khả dụng khi có thay đổi. Trong lúc gửi khóa form và chống submit trùng.
  Hủy bỏ thay đổi đang nhập, giữ thông tin server đang hiển thị.
- PUT thành công với đúng user mới cập nhật session và đóng editor. Tên ở header,
  trang cá nhân và composer/feed dùng cùng session; không cần reload để đổi tên.
  GET/refresh cũ đến sau PUT không được ghi đè tên vừa lưu.
- Lỗi mạng/timeout/response không xác nhận được giữ draft và khóa ghi tiếp.
  **Tải bản đã lưu** GET dữ liệu rồi thay draft theo thông báo; không tự replay PUT.
  Cờ cần kiểm tra giữ qua navigation/unmount/kiểm tra phiên tạm thời, kể cả Hủy.
- Draft chỉ ở RAM theo user ID; giữ khi đổi route/lỗi phiên tạm, xóa khi logout/
  guest/đăng nhập lại, mất khi reload hoặc đóng tab. Request cũ bị hủy/kiểm tra
  generation và user/account ID để không sửa phiên khác.

```text
/profile → MyProfilePage → ProfileEditor → profileStore
                              ↓               ↓
                        profileDrafts    profileService
                             RAM              ↓
                             authSession.updateUser / reloadUser
                                          ↓
                                PUT / GET /v1/account/me
                                          ↓
                             publish user đã xác nhận → header/page
```

## File chính

| File | Vai trò |
| --- | --- |
| `src/features/profile/MyProfilePage.jsx`, `profile.css` | Trang xem/form responsive và trạng thái |
| `ProfileEditor.jsx` | Sáu trường, lỗi theo field, focus, Lưu/Hủy/reconcile |
| `profileValidation.js` | Whitelist, validation, diff/null và link website an toàn |
| `profileDrafts.js`, `profileRuntime.js` | Draft RAM user-scoped, dọn theo phiên |
| `profileStore.js` | Mutation dedup, abort, error/notice và cờ chưa rõ kết quả |
| `profileService.js` | Validate và chỉ gửi field thay đổi qua session |
| `src/features/auth/session.js` | PUT/GET user, kiểm tra identity và chống GET cũ ghi đè |
| `tests/profile.test.js` | 15 tests validation/draft/races/session và không replay PUT |
| `scripts/profileIntegration.cjs` | DB/API local thật, tài khoản tạm và cleanup scoped |

## Đã kiểm tra và giới hạn

- **110/110 unit tests**, ESLint và production build pass.
- `npm.cmd run test:profile:integration` pass: hai user tạm, sáu field, partial
  update, null/empty/whitespace clear, type/Unicode/date/URL errors, không partial
  write khi validation lỗi, identity/account/role/avatar isolation, frontend service
  cập nhật session ngay, restore và reload. Dọn đúng các tài khoản của lần chạy.
- In-app browser desktop/mobile 390×844: prefill, Hủy, tên/URL không hợp lệ, lỗi
  HTTP 400 cạnh website và giữ draft, navigation giữ draft, lưu đủ sáu field,
  header đổi ngay, reload vẫn đúng, clear năm field tùy chọn và lưu trên mobile.
  Date input dùng keyboard native để commit giá trị. Không tràn ngang toàn trang;
  đã reset viewport. Không lỗi React/runtime; HTTP 400 là ca validation chủ động.
- Browser dùng user tạm riêng đã xóa cùng profile; không đổi dữ liệu demo có sẵn.
  Đã khôi phục đăng nhập demo sau test. Screenshots nằm ngoài repo trong workspace
  visualizations (`profile-edit-desktop.png`, `profile-edit-mobile.png`).
- Lỗi mạng/abort/race được mô phỏng trong unit tests; chưa cắt mạng thật ở browser.
  Chưa có version/ETag, lịch sử sửa, autosave hoặc đồng bộ realtime sang thiết bị
  khác. Bài/comment đã tải ở tab khác có thể giữ tên cũ đến khi đọc lại.
- **Phát hiện auth tại mốc profile (đã sửa ở task sau):** integration guest/login/restore/
  refresh pass, nhưng cookie trước logout vẫn được refresh (200 thay vì 401),
  tái hiện cả với session.js trước task. Không ghi toàn bộ auth integration là pass.
  Xem [phát hiện](../../docs/backend_docs/AUTH_REFRESH_REVOKE_FINDING.md) và
  [bản sửa đã pass toàn bộ auth integration](../../docs/backend_docs/AUTH_REFRESH_TOKEN_FIX.md).

Contract validation và compatibility: [PROFILE_FIELDS_FIX.md](../../docs/backend_docs/PROFILE_FIELDS_FIX.md).
