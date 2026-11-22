# Trình xem ảnh bài viết

Triển khai local 2026-11-07. Không backend/migration/dependency mới.
Không commit/push/merge/deploy trong task này.

Nghiệm thu UI desktop/mobile giả lập đã hoàn tất 2026-11-09; đã sửa vòng
focus bàn phím. Xem [báo cáo nghiệm thu](POST_PHOTOS_SHARE_UI_ACCEPTANCE_2026_11_09.md).

## Luồng

- PostPhotoTrigger thay liên kết ảnh mở tab mới trên PostCard dùng chung ở
  feed, hồ sơ, detail và saved. Tab Ảnh hồ sơ dùng cùng trigger, giữ post/media
  identity và đường Xem bài gốc → quay lại tab Ảnh. Avatar/cover giữ viewer cũ.
- Viewer tải lazy, render portal ở body để tránh style grid của PostCard ảnh
  hưởng. Native dialog nền tối, ảnh object-fit contain, tên người đăng từ lượt
  đọc mới, bộ đếm ảnh, trước/sau, thumbnail, bàn phím ←/→ và Escape.
- Mở đúng media_id vừa bấm, xem toàn bộ ảnh của bài kể cả ảnh ngoài bốn ô preview.
  VIDEO không nằm trong danh sách ảnh, tiếp tục phát qua controls hiện có.
  Chuyển ảnh theo vòng; một ảnh không có nút trước/sau.
- Touch dùng pointer cùng ID, chuyển khi ngang ít nhất 48px và trội hơn dọc
  1.5 lần; hủy khi pointercancel/multi-touch. Giữ pan-y/pinch-zoom cho browser.
- Khóa cuộn body khi mở, khôi phục overflow cũ khi đóng; focus về trigger với
  preventScroll. Thumbnail chỉ cuộn rail ngang. Có CSS desktop/mobile/safe-area.
  Browser desktop/390/320 đã nghiệm thu; thiết bị cảm ứng thật còn chờ.

## Quyền và trạng thái

Mỗi lần mở tạo store theo viewer/user, GET lại bài bằng request đã auth. Không
seed URL/author từ card cũ; trước khi xác nhận quyền không render main image hoặc
thumbnail trong dialog. Dùng danh sách IMAGE mới từ API, loại duplicate ID,
sanitize URL bằng resolveMediaUrl. Legacy thiếu ID có fallback index gốc.

Retry ảnh/API và focus/visibility resume đều đọc lại bài; xóa URL/author cũ ngay
khi bắt đầu đọc. Giữ media_id đang chọn qua reorder. Nếu ảnh bị gỡ, không tự
đổi sang ảnh khác: báo và để người dùng chọn thumbnail khác. Không còn ảnh thì
hiện trạng thái rỗng. 403/404 hiện bài không còn khả dụng, không giữ ảnh cũ.
Không có realtime thu hồi quyền khi đang xem; quyền lấy tại thời điểm API đọc.

Main image có loading/error/retry, thumbnail lỗi dùng icon và vẫn chọn được.
Retry reauthorize rồi remount image; không sửa query URL (giữ signed URL nếu có).
Abort/lifecycle guard bỏ phản hồi đọc cũ khi đóng/đổi user/StrictMode restart.
Đăng xuất unmount viewer và xóa image URLs khỏi store. Không cache ảnh trong
localStorage/store dùng chung. URL ảnh `/uploads` vẫn theo policy static hiện có,
khung xem không thay việc bảo vệ file ở backend.

## Kiểm chứng

- 328 client tests (11 mới): lọc media/URL/order/duplicate, ảnh ngoài preview,
  navigation/reorder/removal/legacy index, revoke/read error/retry/invalid payload,
  abort/StrictMode, keyboard, swipe và identity từ tab Ảnh. Lint/build đạt.
- `npm run test:photos:integration`: HTTP qua Vite/API/PostgreSQL, hai user và
  ảnh PNG fixture riêng; upload năm ảnh/serve file, mixed VIDEO, chọn đúng ảnh,
  feed/profile/saved entry data, media đã gỡ/URL sai, own PRIVATE, người ngoài
  PRIVATE, unfriend FRIENDS, block hai chiều, PUBLIC→PRIVATE, soft-delete và
  guest 401. Đã dọn accounts/tokens/posts/media/files/saves/relations/settings.
- Mốc triển khai 2026-11-07 chưa dùng được browser. Đã bổ sung nghiệm thu UI
  2026-11-09: đủ feed/profile/detail/saved/gallery, bài một/năm ảnh, quay vòng/thumbnail,
  keyboard/focus/Escape, Xem bài gốc/quay lại gallery, ảnh lỗi/repair/retry,
  desktop/390/320. 368 tests, lint/build và photos/share integration đạt;
  dọn QA và 24 số đếm/hash khớp. Chi tiết/bằng chứng ở báo cáo đầu file.

## Nghiệm thu còn lại

Còn điện thoại thật/landscape, vuốt ngang/dọc, pinch và safe-area; screen
reader, ngắt mạng/logout khi viewer mở và phát mixed video qua UI. Quyền sâu
và lifecycle đã kiểm tra unit/integration; không thay cho nghiệm thu UI.
Chưa có zoom/pan tùy chỉnh, deep link theo ảnh hoặc thumbnail nhiều bài cùng viewer.
