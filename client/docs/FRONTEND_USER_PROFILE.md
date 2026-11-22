# Xem hồ sơ thành viên

Mốc 2026-11-04: nhánh `codex/frontend-user-profile` từ `6c6dda4`. API ở commit
`5dd8274`; frontend lưu riêng. Đã kiểm thử local, chưa push/merge/deploy.

## Luồng sử dụng

1. Bấm tên hoặc avatar ở Bạn bè (gồm các tab lời mời và Tìm người), bài viết
   hoặc bình luận để vào `/users/:userId`. Nếu chưa đăng nhập, đăng nhập xong
   sẽ quay lại đường dẫn hồ sơ hợp lệ. ID của mình chuyển về `/profile`.
2. Trang chỉ đọc gọi `GET /api/v1/account/users/:userId`. Tên, username và avatar
   hiển thị khi hồ sơ khả dụng; ảnh bìa, giới thiệu, ngày sinh, giới tính, nơi sống,
   website, học vấn, công việc, tình trạng mối quan hệ và sở thích theo quyền API.
3. Dùng nút theo trạng thái: Kết bạn → hủy lời mời đã gửi; chấp nhận/từ chối lời
   mời đã nhận; hủy kết bạn có xác nhận. Trang tải lại quyền từ API sau khi server
   xác nhận thay đổi. Khi lỗi đọc có thể thử lại; hồ sơ không khả dụng dùng chung
   thông báo “Không tìm thấy hồ sơ”.

| Quyền | Thành viên khác xem được |
| --- | --- |
| PUBLIC | Cơ bản, giới thiệu và chi tiết |
| FRIENDS, đã kết bạn | Cơ bản, giới thiệu và chi tiết |
| FRIENDS, chưa kết bạn | Cơ bản và giới thiệu theo chính sách hiện có |
| PRIVATE | Cơ bản, kể cả khi đã kết bạn |
| Chặn theo một trong hai chiều, tài khoản inactive hoặc không tồn tại | 404, không có thông tin hồ sơ |

Chỉ hiện “Chưa cung cấp” khi có quyền xem nhưng chưa có giá trị. Các mục bị
ẩn được bỏ khỏi API/UI. Email và số điện thoại không đi vào DTO hồ sơ thành viên.
Xem [hợp đồng API](../../docs/backend_docs/USER_PROFILE_VIEW_API.md).

## Tổ chức code

- `app/AppRoutes.jsx`, `app/RouteFocus.jsx`, `features/auth/returnTo.js` và
  `services/userProfilePath.js`: route bảo vệ, title/focus, ID và đường dẫn quay lại.
- `components/ui/UserProfileLink.jsx`: liên kết dùng chung cho tên/avatar;
  khi không có ID hợp lệ vẫn hiển thị tác giả dưới dạng văn bản/ảnh.
- `features/profile/UserProfilePage.jsx`, `member-profile.css`, `ProfileCover.jsx`:
  trang thành viên responsive và thành phần cover dùng chung với `/profile`.
- `features/profile/userProfileService.js`: xác thực đúng ID và contract, chỉ giữ
  các trường cho phép. `userProfileStore.js`: hủy các GET cũ khi đổi người/phiên,
  bỏ chi tiết cũ lúc làm mới hoặc trong khi chưa xác nhận quyền; không cache hồ sơ
  qua route. Khi ghi thành công nhưng đọc lại lỗi, thử lại chỉ gửi GET.
- `features/friends/relationshipStore.js`, `RelationshipControls.jsx` và
  `friendsMemory.js`: dùng chung thao tác với Bạn bè, kiểm tra trạng thái và ID
  trước khi ghi, chống bấm trùng. Nếu kết quả ghi chưa rõ, giữ cờ trong RAM theo
  phiên/người được xem để kiểm tra trạng thái trước thao tác tiếp; không tự gửi lại.

## Kiểm thử và giới hạn

- Client: `npm.cmd test` **172/172** (17 mới), lint và build pass; backend **15/15**
  unit tests auth/media/details. Unit tests mô phỏng lỗi mạng, request chậm,
  đổi profile/phiên và quyền cũ sau thay đổi quan hệ.
- `npm.cmd run test:user-profile:integration`: API/DB thật qua Vite; kiểm tra
  quyền/field ẩn/null, guest/self/no-store, block hai chiều/inactive/missing,
  3 vòng mỗi race read/accept, read/unfriend, read/block, và frontend service/store
  nhận đúng quyền sau accept/unfriend. Hồi quy friends/feed/auth/profile-details pass.
- In-app browser 1280×900 và 390×844: đăng nhập rồi quay đúng URL, reload, mở từ
  bốn điểm vào, self redirect, ảnh thật tải được, đủ năm thao tác quan hệ,
  chi tiết hiện/ẩn sau accept/unfriend, dialog focus “Giữ lại”, PRIVATE không lộ
  bio/cover, block hiện 404 chung và bỏ danh tính cũ; mobile không tràn ngang.
  Đã reset viewport, đăng xuất, dọn đúng ba user fixture cùng bài/bình luận/ảnh
  thử. Ảnh kiểm thử: `user-profile-desktop.png`, `user-profile-mobile.png`.
- Quyền theo lần đọc; cập nhật từ tab/thiết bị khác cần làm mới. URL media đã biết
  vẫn do `/uploads` phục vụ công khai như trước. Chưa có bài viết trên hồ sơ hoặc
  giao diện block/unblock; không đổi schema, dependencies hay AI matching.
