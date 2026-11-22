# Bài viết trên hồ sơ và trang chi tiết

2026-11-04, hai task được duyệt cùng lượt; chỉ lưu local.

## Task 1 — bài viết theo tác giả

Branch `codex/frontend-profile-posts`, commit `27bc32c`, từ `f15392a`.
`ProfilePosts` nối vào hồ sơ mình và thành viên. `profilePostsService` kiểm tra
hồ sơ khả dụng rồi gọi `GET /posts/users/:userId?page&limit`. Quyền chi tiết hồ
sơ độc lập với bài: hồ sơ PRIVATE vẫn có thể có bài PUBLIC. Server lọc bài theo
người xem, quyền bài và quan hệ. Phân trang dùng `current_page`, `has_next`, giữ
thứ tự API và dedup ID. Có loading/rỗng/error/retry/load more.

`PostCollection` dùng `feedStore` và `PostCard` hiện có cho LIKE, comment/reply,
sửa/xóa chính chủ. Tùy chọn clearOnRefresh bỏ nội dung cũ khi đọc lại; 404 khi
tải thêm bỏ cả danh sách. Trang thành viên unmount danh sách trong thao tác quan
hệ hoặc khi cần xác nhận quyền; mount lại sau profile GET xác nhận. Request cũ
bị hủy khi rời route/đổi tài khoản.

## Task 2 — chi tiết bài viết

Branch `codex/frontend-post-detail` từ `27bc32c`. `/posts/:postId` qua RequireAuth,
safeReturnTo cho phép quay lại sau login. Bấm thời gian đăng trên card ở feed hoặc
timeline mở trang này, giữ đường dẫn nguồn hợp lệ để quay lại. URL trực tiếp có
fallback về `/feed`. `PostDetailPage` dùng adapter `postDetailService` gọi GET một
bài và xác nhận đúng ID; không phân trang. Bình luận tự mở, có thể thu gọn.

Thao tác ghi dùng cùng controller như feed; không tự replay. Nếu GET hoặc thao
tác báo 404, nội dung bị bỏ; xóa thành công cũng bỏ card. Có loading, lỗi/thử lại,
thông báo không khả dụng. Làm mới luôn bỏ dữ liệu cũ trước khi đọc lại quyền.

## Kiểm thử đã chạy

- Task 1: 175 client tests, lint/build và user-profile integration mở rộng pass.
- Task 2: 178 client tests, lint/build pass; user-profile integration kiểm tra
  timeline self/PUBLIC/FRIENDS/PRIVATE, phân trang, accept/unfriend/block, đọc bài
  FRIENDS trước/sau hủy bạn, từ chối bài PRIVATE của người khác.
- Feed integration pass tạo/LIKE/sửa/xóa/quyền/media/rollback/races. Comments
  integration pass comment/reply/LIKE/edit/delete/quyền/rollback/races. Các script
  dùng fixture riêng, đã dọn dữ liệu tạo trong lần chạy, không reset DB.
- **Chưa kiểm tra browser desktop/mobile cho hai task:** công cụ trả “Local
  browser use is disabled in Work settings”. Không có ảnh nghiệm thu mới.

## Kiểm tra UI còn lại

Mở `/profile`, hồ sơ thành viên và kiểm tra phần Bài viết; bấm thời gian để vào
chi tiết, mở lại URL/reload/login-return/back. Thử LIKE, bình luận/trả lời, sửa/
xóa bài fixture; thử accept/unfriend và quyền bài. Kiểm tra 1280×900, 390×844,
focus và tràn ngang. Dùng tài khoản/bài thử riêng, giữ dữ liệu demo hiện có.

## Giới hạn

Chưa realtime/cross-tab: quyền được cập nhật khi đọc lại hoặc thao tác. Offset
pagination có thể lệch khi dữ liệu thay đổi; dedup không phục hồi bài bị bỏ qua,
cần Làm mới. Quay lại danh sách tải mới, chưa khôi phục vị trí scroll/page cũ.
Ảnh `/uploads` vẫn public khi biết URL. Không thay backend/schema/dependency,
không push/merge và không chỉnh phần AI.
