# Nghiệm thu Thông báo realtime — 2026-11-09

Hoàn tất local bằng hai tài khoản QA An/Bình, nhiều tab của An. Phần chính
dùng IAB ở `127.0.0.1:5173` và `qa-notify.localhost:5173` để tách cookie,
giữ phiên Nam ở localhost. Edge gặp lỗi công cụ nên chuyển sang IAB.
Không migration/dependency/.env mới, chưa commit/push/merge/deploy.

## Kết quả UI

| Ca | Kết quả quan sát |
| --- | --- |
| Dữ liệu cũ | 26 SYSTEM chưa đọc, trang 12→24; cuối lượt tải đủ 31 mục/ba trang, không trùng |
| Tương tác thật | Bình thích/bình luận bài An, gửi lời mời và một TEXT: badge An 26→27→28→29→30 ở hai tab |
| Danh sách đang đọc | Giữ 24 dòng, không tự chèn thông báo mới. Có nút tải cập nhật; paging cũ bị khóa |
| Vị trí đọc | Trước sửa thẻ cuối lệch 46px; sau sửa bình luận mới giữ top=475,921875px trước/sau, 24 dòng nguyên trạng |
| Tải cập nhật | Chủ động tải về trang 1 thấy đúng MESSAGE/FRIEND_REQUEST/POST_COMMENT/POST_LIKE mới |
| Đọc một | SYSTEM cũ26: badge 30→29, dòng tương ứng tab khác chuyển Đã đọc |
| Đọc tất cả | Badge về0 ở hai tab; sau sửa, từng dòng tab khác bỏ trạng thái/nút chưa đọc ngay |
| Bộ lọc | Chưa đọc giữ trong URL; tải lại bản cập nhật hiện Bạn đã đọc hết thông báo |
| Đích MESSAGE | Sau sửa bấm thông báo mở đúng DIRECT, thấy TEXT Bình đã gửi; quay lại browser history được |
| Đích bạn bè | Request mở Lời mời đã nhận, An chấp nhận; Bình nhận FRIEND_ACCEPT, bấm mở hồ sơ An |
| Đích bài viết | Comment mở đúng bài và thấy bình luận QA; notification tới PRIVATE của Bình trả Nội dung này không còn khả dụng |
| Tải lại trực tiếp | Sửa lỗi initial loading/StrictMode; reload thẳng `/notifications` tự tải được danh sách |
| Tách tài khoản | Bình0 khi tạo bốn tương tác tới An; chỉ tăng1 khi An chấp nhận, bấm mở rồi về0 |

Đã tạm dừng đúng API local, giữ Vite/DB. An tab2 Làm mới nhận lỗi Chưa tải
được thông báo, badge không giả0 khi chưa đọc được số đếm. Tạo một SYSTEM
QA trong DB lúc API ngắt rồi bật API lại: hai tab tự nhận badge1, An tab1
giữ31 dòng cũ và chưa chèn SYSTEM mới. Tab2 bấm Thử tải lại nhận đúng một
SYSTEM; đọc mục này cập nhật tab khác về0. Đây là kiểm thử API gián đoạn,
không phải ngắt đường Internet của thiết bị. API đã khôi phục, health OK.

Desktop và mobile giả lập390×844/320×740: header/badge, toolbar xuống dòng,
card dài, nút đọc và vùng cuộn đạt. PageWidth375/305 với viewport390/320,
không tràn ngang; screenshot mobile lấy từ tab QA được chọn đúng viewport.
Không thấy Uncaught error; lỗi request trong bước ngắt API là dự kiến.

## Các sửa đổi

1. `notificationService.js` giữ conversation_id hợp lệ trong DTO và ánh xạ
   MESSAGE bằng messagePath. Không dùng URL tùy ý từ payload; ID sai giữ
   dòng thông báo nhưng không tạo liên kết. Quyền chat vẫn do API kiểm tra.
2. `notificationStore.js` áp read_all cho mọi dòng đã tải, cùng số đếm đọc
   lại từ API; response trang cũ không thể khôi phục nút chưa đọc. Giữ vị trí/
   bộ lọc, có nút tải lại danh sách để đối chiếu snapshot Chưa đọc.
3. `NotificationsPage.jsx` chụp vị trí dòng đang nhìn trước store publish,
   bù độ dịch sau commit layout. Nút tải thêm giữ chỗ nhưng disabled khi có
   bản cập nhật để không làm co trang/lệch offset. Không auto-insert dòng mới.
4. Store start khởi động lại GET danh sách đã bị hủy khi provider StrictMode
   cleanup chạy giữa hai lượt effect. Hint tới lúc GET đầu còn pending làm
   đọc bù trang đầu, tránh treo loading hoặc trang trống bắt người dùng bấm lại.

## Kiểm tra tự động

372/372 client tests, ESLint, production build đạt. Bốn ca unit bổ sung:
MESSAGE DTO/đích an toàn, read_all khi trang cũ đang tải, hint khi đọc trang
đầu và thứ tự child/provider StrictMode. UI scroll được đo trực tiếp.

`test:notifications:integration`, `test:notifications:realtime` và hồi quy
`test:reactions:realtime` đạt với HTTP/Socket.IO/PostgreSQL thật. Realtime
integration bổ sung xác nhận MESSAGE giữ đúng conversation_id/đích chat và
read_all cập nhật từng dòng ở hai runtime. Các ca cũ gồm recipient isolation,
quyền, repeated reads, offline/reconnect, mute, logout vẫn đạt. Main chunk
còn cảnh báo508,30 kB; không thay ngưỡng build để ẩn cảnh báo.

## DB, dọn QA và bằng chứng

DB UI xác nhận An32 mục, Bình1, cả hai unread0: An SYSTEM27, POST_LIKE1,
POST_COMMENT2 (gồm fixture quyền), FRIEND_REQUEST1, MESSAGE1; Bình FRIEND_ACCEPT1.
Đúng một request ACCEPTED/friendship/reaction/comment/TEXT. Các mục cũ,
fixture quyền và offline được tạo riêng; bốn tương tác là thao tác UI thật.

Dọn đúng hai account/profile/tokens, hai bài/reaction/comment, một chat/
members/message/receipts, request/friendship và toàn bộ notice/delivery log QA.
Credentials thử xóa. Sau UI và sau cả ba suite, 26 số đếm/26 hash bảng nghiệp
vụ bằng baseline, gồm FriendRequest/UserNotificationSetting. Nam và dữ liệu
cũ giữ nguyên: Account36/User34/Post27/Reaction28/Notification37/Message31.
IAB QA tabs đóng, viewport reset. Tab Edge cũ không còn trong session điều
khiển; không đóng các tab khác của người dùng. API/Vite hoạt động.

Visualization session `01a1b555-b208-7961-b0b5-d2005ff482eb`:
`notifications-ui-desktop.png`, `notifications-ui-mobile-390.png`,
`notifications-ui-mobile-320.png`; `notification-ui-live-anchor.json`,
`notification-ui-pages.json`, `notification-ui-evidence.json`,
`notification-ui-before/after.json`, `notification-ui-final-after.json`.
Không ghi token/password trong báo cáo/status.

Chưa nghiệm thu điện thoại cảm ứng thật/screen reader, badge99+ qua UI,
network throttling hoặc mất response ngay trong thao tác đọc qua UI. Những
ca ghi chưa rõ/race được unit/integration kiểm tra. Danh sách offset có thể
dịch khi có ghi mới, nên khóa tải thêm đến khi người dùng tải bản cập nhật.
Push hệ điều hành, giao diện xóa thông báo và multi-node/outbox là phạm vi khác.
