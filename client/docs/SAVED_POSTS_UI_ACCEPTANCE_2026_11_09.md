# Nghiệm thu UI Lưu bài viết — 2026-11-09

Đã hoàn tất plan nghiệm thu bằng QA riêng và sửa hai lỗi phân trang thực tế.
Chỉ thay đổi local; chưa commit/push/merge/deploy, không migration/dependency mới.

## Phạm vi và dữ liệu thử

IAB dùng An tại 127.0.0.1:5173 và Bình tại qa-saved.localhost:5173, tách cookie
và giữ phiên Nam ở localhost. Hai account/profile QA, một friendship, 23 bài
chữ do Bình tạo; bài21 FRIENDS, các bài khác PUBLIC ban đầu. An lưu22 bài,
bài23 chưa lưu và có sẵn một LOVE/một bình luận. Fixture được tạo qua helper
local ngoài repo; thao tác lưu/bỏ lưu, điều hướng, logout/login thực hiện qua UI.
Đổi quyền/xóa mềm/hủy bạn/chặn/bỏ chặn qua service HTTP thật, phát hint socket.

Ảnh và Chia sẻ trong Saved đã nghiệm thu ở
`POST_PHOTOS_SHARE_UI_ACCEPTANCE_2026_11_09.md`; không lặp lại mốc đó.

## Kết quả UI

- Lưu bài23 ở feed: nhãn Đã lưu/pressed đúng, LOVE1/comment1 không đổi.
  Mở hồ sơ Bình → chi tiết, đọc bình luận, quay lại → menu avatar → Saved;
  trạng thái giữ đúng. Reload vẫn có bài23 mới lưu ở đầu.
- Tải10→20→23: thứ tự23..01, không trùng hoặc thiếu. Bỏ lưu12 bằng Enter,
  bỏ lưu22 bằng chuột: card mất sau xác nhận, nhắc làm mới, khóa tải tiếp.
  Refresh trả trang đầu đúng, bù bài kế tiếp. Chỉ reset lượt lưu An trên đúng
  23 QA trước ca quyền độc lập; không reset dữ liệu ứng dụng.
- Đổi22 PRIVATE khi card đang được watch: gỡ ngay, còn9 card. Sau bản sửa
  hiện nhắc làm mới và không cho tải offset cũ. Refresh rồi tải10→20→22,
  đúng23..01 trừ22, gồm bài13 từng bị bỏ sót trước sửa.
- Xóa mềm20 và hủy friendship: refresh loại20/21; không còn xem PRIVATE22.
  Các card đang ngoài vùng watch không được coi là đã thu hồi tức thì.
  Khi block, các card đang tải được gỡ; refresh hiện trạng thái rỗng. Unblock
  rồi refresh khôi phục bài PUBLIC còn khả dụng, không khôi phục FRIENDS21.
- Bình vào Saved thấy rỗng, tự lưu23 thấy đúng một bài. An logout rồi login
  Bình trên cùng origin chỉ thấy một bài của Bình, đổi lại An thấy bộ sưu tập
  An; không lẫn cache/cờ lưu. Phiên Nam không bị đăng xuất.
- Tạm dừng API local đã xác minh, giữ Vite/DB. Bình bỏ lưu23 ở Saved và lưu19
  ở tab feed khác: cả hai hiện Kiểm tra trạng thái lưu/Chưa rõ kết quả. An
  refresh Saved thấy lỗi và Thử tải lại. Bật API lại: GET của Bình xác nhận23
  vẫn lưu và19 chưa lưu; không có thao tác tự replay. Sau đó chủ động bỏ lưu23
  và lưu19 bằng Enter thành công. Retry của An trả đúng10 bài trang đầu.
- Bản sửa lỗi refresh được thử lại bằng một lượt API ngắt: cards0/retry1/
  Xem thêm0; sau bật API và retry trở về trang đầu10 bài.
- Desktop,390×844,320×740: nội dung/nút xuống dòng, không tràn ngang. Đo
  scrollWidth375/305 tương ứng viewport390/320 (trừ scrollbar). Enter/Space
  thực hiện đúng lưu/bỏ lưu. Space bỏ lưu19 ở mobile gỡ card và khóa tải tiếp.
  Chi tiết mở từ Saved có link quay lại `/saved`; sau quay lại tải đủ19 bài
  khả dụng không trùng/thiếu:23,18..01.

## Hai lỗi đã sửa

1. `feedStore.removeUnavailablePost` chỉ gỡ card mà giữ offset Saved. Trước
   sửa, sau thu quyền22, tải trang2 chỉ có19 card và mất bài13. Nay đánh dấu
   Saved cần làm mới, khóa offset tiếp; một version riêng giữ cảnh báo nếu
   thu quyền xảy ra trong refresh hoặc load-more đang chờ. Chỉ lần refresh
   bắt đầu sau thay đổi mới xóa cảnh báo. Feed thường vẫn tải tiếp bình thường.
2. Collection dùng clearOnRefresh xóa card nhưng giữ hasNext/cursor cũ. Khi
   refresh lỗi, UI vẫn có Xem thêm và có thể bỏ trang đầu. Nay xóa cả cursor
   và hasNext khi bắt đầu refresh; lỗi chỉ cho retry từ trang đầu. Áp dụng
   chung cho các collection vốn xóa nội dung cũ khi làm mới.

## Kiểm tra và dọn QA

375/375 client tests, ESLint, production build đạt. Saved có 12 tests gồm ba ca
bổ sung cho các lỗi trên, cả race refresh/load-more. Ba suite đạt lần lượt:
`test:saved:integration`, `test:feed:integration`, `test:reactions:realtime`.
HTTP/Vite/API/PostgreSQL và Socket.IO thật; fixture của từng suite tự dọn.
Main chunk 508.41 kB còn cảnh báo vượt 500 kB; không đổi ngưỡng build.

DB cuối UI: An22 hàng SavedPost (gồm hàng đã mất quyền/bài xóa vẫn giữ),
Bình1 hàng cho19; đúng một LOVE/một comment ở23, không có cặp lưu trùng,
không tạo Notification. Dọn hai QA/account/profile/tokens/settings,23 bài,
lượt lưu/reaction/comment/quan hệ QA và credentials. So sánh26 bảng nghiệp
vụ cả count và SHA256 sau UI và sau mọi suite: khớp baseline. Dữ liệu gốc:
Account36/User34/Post27/PostReaction28/Notification37/Message31. Giữ ml/CSV.

Đóng bốn tab QA, reset viewport. API node index.js/NODE_ENV=test đã phục hồi,
health OK, Vite/login200. Không đổi .env, không reset DB/volume.

Bằng chứng ngoài repo trong visualization session
`01a1b555-b208-7961-b0b5-d2005ff482eb`: `saved-desktop.png`,
`saved-mobile-390.png`, `saved-mobile-320.png`; `saved-ui-evidence.json`,
`saved-ui-before.json`, `saved-ui-after.json`, `saved-ui-final-after.json`.
Credentials thử không có trong báo cáo/status và đã xóa sau cleanup.

## Giới hạn

Chưa cảm ứng thật/screen reader hoặc mất response sau commit qua UI. UI ngắt
API trước request, không ngắt Internet của thiết bị; unknown-write/race có
unit/integration. Cờ lưu từ tab/thiết bị khác cần làm mới. Card ngoài vùng
watch cần đọc/tương tác lại để kiểm tra quyền; bài khôi phục quyền cần refresh.
Chưa thư mục/tìm trong Saved. URL ảnh static giữ chính sách hiện có.
