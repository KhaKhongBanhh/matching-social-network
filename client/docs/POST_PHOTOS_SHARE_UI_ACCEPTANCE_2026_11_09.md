# Nghiệm thu UI khung ảnh và Chia sẻ — 2026-11-09

Đã nghiệm thu local bằng trình duyệt tích hợp và Edge, hai phiên An/Bình;
fixture gồm ba QA, bốn bài/tám ảnh PNG tổng hợp, một DIRECT và 16 GROUP.
Chỉ gửi tới các hội thoại QA. Một lượt QA bổ sung chỉ kiểm tra vòng focus.
Không migration/dependency/.env mới; chưa commit/push/merge/deploy.

## Khung ảnh

| Điểm mở/ca | Kết quả quan sát |
| --- | --- |
| Feed | Bấm ảnh 4 mở 4/5; tiếp tới 5/5 ngoài bốn ảnh preview |
| Chuyển ảnh | Nút tiếp, ArrowRight quay vòng 5→1, thumbnail chọn 3/5 |
| Hồ sơ/Bài viết | Mở đúng ảnh 2/5 |
| Bài đã lưu | Mở đúng ảnh 3/5, giữ cờ Đã lưu |
| Chi tiết | Có đủ năm trigger, mở đúng 5/5 |
| Tab Ảnh hồ sơ | Ảnh số 8 trỏ đúng media 5/5; Xem bài gốc rồi Quay lại về `/profile?tab=photos` |
| Bài một ảnh | 1/1, không có nút trước/sau |
| Ảnh lỗi | URL QA trả 404, hiện Không tải được ảnh/Thử tải lại; retry vẫn lỗi khi nguồn còn thiếu |
| Khôi phục | Sửa riêng URL QA rồi bấm Thử tải lại: ảnh tải đủ naturalWidth1000, không còn alert |
| Bàn phím/đóng | Shift+Tab/Tab vòng trong dialog, Escape/nút đóng trả focus về trigger, giữ scroll và khôi phục overflow |

Desktop 1280×720, mobile giả lập 390×844 và 320×740 đã xem hình/đo DOM.
Viewer bằng viewport ở mobile, trang không tràn ngang; thumbnail cuộn rail
riêng ở 320, main image object-fit contain và bộ đếm đúng. Own PRIVATE mở
được ảnh. Người nhận link PRIVATE bị từ chối ở trang chi tiết, không có ảnh.

## Chia sẻ

- Mở dialog từ feed, hồ sơ, saved và detail. Nguồn/link đúng bài, trạng thái
  gửi được giữ qua điều hướng; dialog nằm portal ngoài PostCard.
- Sao chép báo thành công và clipboard khớp chính xác URL bài QA.
- Tải 15→17 hội thoại, tìm Bình/nhóm 16, chọn đúng DIRECT/GROUP. Note và
  đích được giữ sau đóng/mở; gửi xong có tên đích và đường Mở cuộc trò chuyện.
- An gửi public + note cho Bình, gửi nhóm 16; Bình đọc được cả DIRECT và
  GROUP ba thành viên. Bấm link public mở đúng bài, Quay lại danh sách về
  chat nguồn. Bình gửi thêm public + note vào nhóm 15 ở viewport mobile.
- An gửi PRIVATE không kèm note: người nhận chỉ có URL, không có nội dung/
  ảnh/preview. Mở link hiện Nội dung này không còn khả dụng, có đường về chat.
- DB xác nhận đúng bốn TEXT/UUID gửi khác nhau, ba public + một PRIVATE;
  PostShare không tăng, không tạo repost. Bài QA đã lưu có đúng một save.
- Desktop/390/320: avatar 38×38, dialog/trang không tràn ngang, vùng danh
  sách/dialog cuộn dọc. Focus vòng tới nút đầu/cuối và tự cuộn nút vào vùng
  nhìn; Escape trả về Chia sẻ, khôi phục body overflow/giữ vị trí trang.

## Lỗi phát hiện và sửa

1. Avatar bị kéo thành hình bầu dục vì quy tắc flex áp lên mọi span con.
   Giới hạn span nội dung bằng `:not(.avatar)`, đo lại 38×38.
2. Native photo dialog cho Shift+Tab ở đầu rơi vào body/browser. Bổ sung
   `components/ui/dialogFocus.js` dùng chung photo/share; lọc control hiện và
   enabled, vòng Tab/Shift+Tab. Focus mặc định cuộn control vào khung nhìn.
3. Share chưa khóa cuộn nền và trả focus khi native dialog còn mở nên trigger
   vẫn inert. Đóng native dialog trước khi trả focus; dùng preventScroll ở
   trigger, portal và khóa/khôi phục body overflow. Đã thử lại trên UI.

`postShareIntegration.cjs` bổ sung dọn NotificationDeliveryLog theo đúng IDs
thông báo fixture trước xóa notification; không đổi nghiệp vụ gửi.

## Kiểm tra và dọn dữ liệu

368/368 client tests, ESLint và production build đạt. Photos integration
HTTP/Vite/API/PostgreSQL đạt: năm ảnh/mixed video, ID chính xác, gỡ ảnh, URL
sai, PRIVATE/FRIENDS/unfriend/block hai chiều/delete và reauthorization.
Share integration đạt: 17 hội thoại, gửi/nhận/quyền, UUID/dedup, lost response
sau commit rồi lookup không replay, thành viên bị loại và block.

Đã dọn đúng QA/account/profile/token, bốn bài/tám file, saves, 17 chat/members,
messages/receipts và notification/delivery logs ở từng lượt. Hai lượt đều
24 số đếm/24 hash nghiệp vụ khớp baseline. Account36/User34/Post27/Reaction28/
Conversation16/Message31/Notification37, dữ liệu Nam giữ nguyên. Credentials
thử xóa, tab QA đóng, viewport IAB/Edge reset; API health OK/Vite login200.

## Bằng chứng và giới hạn

Visualization session `01a1b555-b208-7961-b0b5-d2005ff482eb` giữ
`photos-ui-*.png` (desktop/mobile-390/mobile-320/error),
`share-ui-*.png` (desktop/success/mobile-390/mobile-320),
`photos-share-before/after.json`, `photos-share-evidence.json` (bốn tin).
Không có token/password trong báo cáo. Main bundle còn cảnh báo khoảng507 kB.

Chưa điện thoại thật, pinch/swipe/safe-area thiết bị thật, screen reader,
clipboard bị từ chối hoặc ngắt mạng/uncertain/logout ngay trong dialog qua UI.
Các ca lifecycle/quyền/mất phản hồi đã kiểm tra unit/integration, không coi
đó là nghiệm thu UI tương ứng. Mixed video được xác minh qua integration,
chưa nghiệm thu phát video UI; task không thêm upload video/zoom tùy chỉnh.
Edge có CDP timeout/capture viewport không ổn định: đã quan sát lại trạng thái,
không phát lại send; ảnh mobile cuối lấy từ IAB với kích thước đúng.
