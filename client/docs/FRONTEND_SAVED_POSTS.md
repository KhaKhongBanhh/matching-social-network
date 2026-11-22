# Bài viết đã lưu

Triển khai local 2026-11-07; nghiệm thu UI và sửa phân trang 2026-11-09.
Chưa commit/push/merge/deploy trong task này.

- Nút Lưu/Đã lưu ở hàng tương tác của PostCard dùng chung trên bảng tin,
  hồ sơ và chi tiết bài viết; hoạt động bằng chuột, chạm và bàn phím.
- Menu avatar và lối tắt bảng tin mở `/saved`. Danh sách mới lưu trước,
  có tải thêm/làm mới, lỗi và trạng thái rỗng. Mở chi tiết rồi quay lại `/saved`.
- SavedProvider giữ cờ lưu theo user trong RAM; chuyển trang giữ trạng thái,
  logout/đổi user bỏ workspace và hủy request. Không lưu nội dung bài viết
  hay access token trong bộ nhớ bền vững.
- Gộp thao tác trùng cho cùng bài, chờ server xác nhận rồi đổi nhãn. Lỗi mạng,
  timeout, 5xx hoặc payload không hợp lệ yêu cầu GET kiểm tra trạng thái,
  không tự gửi lại thao tác ghi. Phản hồi đọc cũ không ghi đè thay đổi mới.
- Bỏ lưu gỡ bài khỏi danh sách đã lưu ngay sau xác nhận. Thay đổi có thể xô
  offset nên hiện nhắc làm mới và tạm ngưng tải trang tiếp. Bản làm mới chỉ
  xóa nhắc nếu không có mutation hoặc thu quyền mới trong lúc đọc. Thu hồi
  quyền/xóa bài qua realtime cũng làm mất hiệu lực offset Saved. Làm mới
  xóa danh sách đồng thời xóa cursor cũ; lỗi tải không cho bỏ qua trang đầu
  bằng Xem thêm. LIKE/comments/content không bị cờ lưu ghi đè.

## API

- `PUT /api/v1/posts/:postId/save`: đặt trạng thái đã lưu, không đổi timestamp
  nếu bài đã được lưu. `DELETE` cùng URL: bỏ lưu tất cả bản ghi của user/bài.
- Giữ `POST` toggle cũ tương thích. Các writer này dùng transaction/khóa User
  để serialize ngay cả khi chưa có SavedPost. Đường PUT kiểm tra quyền xem
  dưới khóa Post; DELETE có thể dọn bản ghi bài đã mất quyền xem/bị xóa.
- `GET /api/v1/posts/saved?page=1&limit=10` chỉ lấy bài còn quyền xem,
  `Cache-Control: private, no-store`. Nhóm theo post_id trước count/phân trang,
  dùng MAX(created_at), tie-break post_id DESC; không trùng nếu DB legacy có
  nhiều SavedPost cho cùng bài. PUT cũng dọn duplicate của đúng user/bài đó.
- Không migration/dependency mới; writer DB trực tiếp ngoài service không có
  bảo đảm chống trùng bằng constraint. Việc lưu không gửi thông báo cho tác giả.

## Kiểm chứng

- 375/375 client tests, lint/build đạt tại mốc 2026-11-09; Saved có 12 tests.
  Ba ca bổ sung kiểm tra offset sau thu quyền, thu quyền trong refresh/more
  đang tải và lỗi refresh không được dùng cursor cũ. Main chunk 508.41 kB
  còn cảnh báo vượt 500 kB.
- `npm run test:saved:integration`: HTTP qua Vite, API và PostgreSQL thật với
  ba tài khoản riêng; concurrent PUT/DELETE, idempotence, timestamp, quyền xem,
  cách ly tài khoản, duplicate legacy và phân trang cùng thời gian, POST cũ,
  private/unfriend/block hai chiều/soft-delete, frontend store round trip,
  rollback và 401. Fixture được dọn sau test.
- `npm run test:feed:integration` đạt hồi quy tạo/sửa/xóa/media/LIKE/quyền xem.
- UI IAB hai QA riêng, 23 bài: feed → hồ sơ → chi tiết → menu avatar → Saved,
  reload, 10→20→23 không trùng/thiếu, bỏ lưu/phân trang, PRIVATE/xóa/hủy bạn/
  chặn/bỏ chặn, logout và đổi lại user đạt. Ngắt API thật: lỗi tải có retry;
  cả lưu/bỏ lưu lỗi yêu cầu GET xác nhận, không tự ghi lại. Enter/Space,
  desktop/390×844/320×740 đạt. API khôi phục, QA dọn; 26 số đếm/hash nghiệp
  vụ khớp trước/sau UI và sau cả ba suite hồi quy. Chi tiết:
  `SAVED_POSTS_UI_ACCEPTANCE_2026_11_09.md`.

## Giới hạn

Chưa có thư mục lưu, tìm trong danh sách hay đồng bộ cờ lưu giữa tab/thiết bị.
Thay đổi lưu từ phiên khác cần làm mới. Card trong vùng watch nhận hint thu
quyền/xóa qua kênh realtime cảm xúc và bị gỡ; card ngoài vùng watch cần tải
lại/tương tác để kiểm tra quyền. Không tự thêm lại bài sau khôi phục quyền.
Nội dung sửa không đồng bộ realtime. Offset có thể dịch do phiên khác thêm/
bỏ lưu; làm mới từ đầu khi cần.
URL ảnh bài viết `/uploads` tiếp tục theo chính sách static hiện có.

Chưa nghiệm thu cảm ứng thật/screen reader hoặc mất response sau commit
ngay trong UI; race/unknown-write có unit/integration. Lượt UI ngắt API
trước request, không phải ngắt Internet của thiết bị. Ảnh/chia sẻ trong Saved
đã nghiệm thu ở `POST_PHOTOS_SHARE_UI_ACCEPTANCE_2026_11_09.md`.
