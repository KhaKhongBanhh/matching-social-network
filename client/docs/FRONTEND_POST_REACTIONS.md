# Cảm xúc bài viết

Triển khai local 2026-11-09. Chưa commit/push/merge/deploy trong task này.

## Hành vi

- PostCard dùng chung trên bảng tin, hồ sơ, chi tiết và bài đã lưu có 6 lựa
  chọn: Thích, Yêu thích, Haha, Wow, Buồn, Phẫn nộ. Mỗi lựa chọn có emoji,
  tên tiếng Việt, màu và dấu chọn theo phản hồi máy chủ.
- Nút chính: chưa chọn thì gửi LIKE, đang chọn thì gỡ cảm xúc hiện tại.
  Mũi tên bên cạnh mở bảng chọn; chọn loại khác để đổi, chọn lại cùng loại
  để gỡ. Desktop hỗ trợ hover; touch/pen giữ 500ms mở bảng chọn và chặn
  click phát sinh sau giữ. Di chuyển hơn 12px, pointercancel hoặc ngón thứ
  hai hủy giữ. Không chặn pointerdown để trình duyệt vẫn xử lý cuộn/pinch.
- Bảng chọn portal có role menu/menuitemradio, aria-checked; nút mở có
  expanded/controls. Arrow keys, Home/End di chuyển focus; Escape đóng và
  trả focus; Tab thoát bảng chọn, click/focus ra ngoài đóng. Khi mở bằng
  bàn phím, focus vào cảm xúc hiện tại hoặc Thích nếu chưa chọn.
- Tóm tắt dưới nội dung gồm tối đa 3 icon phổ biến và tổng cảm xúc. Tên/số
  lượng của đủ các loại có qua nhãn trợ năng và tooltip. Chưa có danh sách
  người thả cảm xúc. Tổng bằng 0 không hiện tóm tắt.
- Bảng chọn đặt trong vùng nhìn thấy, theo nút khi cuộn/resize, đóng khi
  nút ra khỏi vùng nhìn thấy. max-width dùng phần trăm để trừ thanh cuộn,
  giữ lề 12px kể cả viewport 320px có scrollbar 15px.

## API và trạng thái

`POST /api/v1/posts/:postId/reactions` nhận `{ type }` trong 6 enum backend
đang có. Cùng loại toggle off; khác loại cập nhật một reaction của user/bài.
Frontend nhận action CREATED/UPDATED/REMOVED, my_reaction và reactions_count;
kiểm tra loại/action/số đếm trước khi cập nhật. toggleLike vẫn là wrapper LIKE
để giữ tương thích các consumer cũ. Không thêm API, migration hoặc dependency.

Store gộp các thao tác đồng thời trên cùng bài thành một promise, không xếp
hàng lựa chọn tiếp theo. Nút khóa khi đang ghi hoặc chưa rõ kết quả. Timeout,
lỗi mạng, 5xx hoặc response không hợp lệ yêu cầu người dùng bấm Kiểm tra trạng
thái: chỉ GET bài để đối chiếu, không tự gửi lại POST. GET lỗi vẫn giữ khóa;
GET xác nhận mới mở thao tác tiếp. 404 gỡ card không còn khả dụng. Nội dung,
comment count và cờ lưu giữ nguyên khi chỉ đổi cảm xúc. Dispose hủy request,
phản hồi muộn của phiên cũ không cập nhật store khác.

## File chính

- `src/features/feed/PostReactionButton.jsx`, `reactions.css`: nút và popup.
- `reactionPress.js`: bộ xử lý giữ/chạm/cuộn có thể kiểm thử độc lập.
- `reactions.js`, `ReactionSummary.jsx`: loại cảm xúc, kiểm tra số đếm,
  xếp icon và vị trí bảng chọn.
- `postService.js`, `feedStore.js`: ghi/đối chiếu; `PostCard.jsx`,
  `FeedPage.jsx`, `PostCollection.jsx`: các điểm nối chung.
- `tests/reactions.test.js`, `scripts/feedIntegration.cjs`: regression.

## Đã kiểm chứng

- 340/340 client tests, ESLint và Vite production build đạt. 12 test mới
  kiểm tra payload/receipt, đổi/gỡ và giữ field khác, bấm lặp, mất phản hồi,
  5xx/GET lỗi, 404, phân trang cũ, dispose/đổi account, giữ/chạm/cuộn/hủy/
  multitouch, xếp icon và vị trí popup.
- Feed integration chạy service/store frontend qua Vite → API → PostgreSQL
  thật: đủ 6 loại và DB row, 24 toggle đồng thời, đổi/gỡ, hai user độc lập,
  đọc lại feed/profile/detail/saved, dedup, mô phỏng mất phản hồi sau commit
  rồi GET đối chiếu, quyền xem và rollback. Saved integration đạt hồi quy.
- Chrome UI: bảng chọn trên feed, summary của dữ liệu cũ; trên bài QA riêng
  chọn lần lượt đủ 6 loại, đổi nhãn/icon/pressed và chọn lại thấy checked.
  Chọn cùng Phẫn nộ để gỡ, nút chính thích/gỡ LIKE, reload vẫn chưa chọn.
  End/Escape/focus và click ra ngoài đạt. Kiểm tra responsive 390×844 và
  320×740; sửa lấn scrollbar ở 320 và đo lại menu x=12..293 trong clientWidth
  305, không tăng chiều rộng nội dung. Viewport đã reset, tab QA đã đóng.
- Bài/tài khoản QA, reactions, thông báo và delivery logs đã dọn theo đúng
  fixture. Bổ sung cleanup thông báo vào feed integration vì DB local thiếu
  cascade chéo schema. Sau chạy lại, 15 số đếm và 15 hash toàn bảng nghiệp
  vụ khớp baseline: Account 36, User 34, Post 27, PostReaction 28,
  Notification 37; các dữ liệu còn lại giữ nguyên.
- Ảnh `post-reactions-desktop.png`, `post-reactions-mobile-390.png`,
  `post-reactions-mobile-320.png` và hash baseline/after nằm trong visualization
  session `01a1b555-b208-7961-b0b5-d2005ff482eb`. Không ghi thông tin đăng nhập.

## Giới hạn

Emoji sử dụng bộ màu của hệ điều hành nên có thể khác nét giữa thiết bị.
Chạm giữ/cuộn/multitouch được unit test bằng sự kiện mô phỏng; chưa nghiệm thu
trên điện thoại cảm ứng thật. Các ca mạng lỗi đã kiểm thử service/store,
chưa ngắt mạng qua browser UI. Cảm xúc khác LIKE cho bình luận chưa có.
Realtime cảm xúc bài viết đã được bổ sung ở mốc dưới.

## Bổ sung danh sách người thả cảm xúc — 2026-11-09

Cụm icon/tổng hiện là nút mở danh sách: Tất cả/6 loại, avatar/tên/link hồ sơ,
tải thêm/làm mới, desktop dialog/mobile sheet và keyboard/focus. 352 tests,
lint/build, integration riêng và Chrome ở 4 entry point đạt; dữ liệu cũ khớp
16 hash sau cleanup. Chi tiết phạm vi, kết quả và giới hạn hiện tại tại
[FRONTEND_REACTION_PEOPLE.md](FRONTEND_REACTION_PEOPLE.md).

## Bổ sung realtime — 2026-11-09

Card và danh sách đang mở tự đồng bộ qua socket hiện có; lựa chọn riêng của
mỗi user đúng trên nhiều tab, reconnect/quyền/mutation race đã kiểm tra.
368 client tests, 15 backend tests, các integration và UI hai QA đạt.
Chi tiết tại [FRONTEND_POST_REACTIONS_REALTIME.md](FRONTEND_POST_REACTIONS_REALTIME.md).
