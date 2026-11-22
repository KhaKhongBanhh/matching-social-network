# Tìm kiếm người dùng và bài viết

2026-11-04, nhánh `codex/frontend-search` từ `a767dba`. Backend fix `f368113`;
frontend lưu riêng. Local, chưa push/merge; không migration/dependency mới.

## Luồng

Nút kính lúp → `/search` → nhập từ khóa và Enter/Tìm kiếm → URL
`/search?q=...&type=users|posts`. Chỉ submit từ khóa mới gửi truy vấn; đổi tab,
làm mới và tải thêm đọc lại API theo từ khóa đã submit. Khi trống không gọi API;
giới hạn 1–200 ký tự Unicode sau trim. URL trực tiếp/reload dùng cùng trạng thái.
API search hiện tự ghi lịch sử; chưa có giao diện lịch sử tìm kiếm.

Tab Mọi người hiển thị avatar, tên, username; bấm mở hồ sơ, thực hiện kết bạn ở
trang hồ sơ. Không hiển thị bio/email/phone. Backend đã bỏ bio khỏi cả SELECT và
DTO search để bảo vệ hồ sơ PRIVATE; contract chi tiết hồ sơ giữ nguyên.

Tab Bài viết dùng PostCollection/PostCard hiện có: LIKE, comment/reply và thao
tác chính chủ. Bấm thời gian vào trang chi tiết, quay lại giữ từ khóa/tab qua
đường dẫn nguồn đã whitelist. Card vừa sửa được cập nhật theo server; làm mới
để lọc lại nội dung theo từ khóa sau sửa.

Cả hai tab có loading, rỗng, lỗi/thử lại và tải thêm. Người dùng phân trang 12,
bài viết 10. Đổi user/query/tab tạo controller mới, abort controller cũ; response
muộn không publish lại. Retry trang lỗi không bỏ qua trang; dedup theo ID.
Không dùng localStorage hoặc cache dùng chung giữa tài khoản.

## File chính

- `features/search/SearchPage.jsx`, `search.css`: form, tab và kết quả.
- `searchService.js`: contract, whitelist người dùng và adapter bài viết.
- `searchPeopleStore.js`: vòng đời GET/phân trang/thử lại/hủy request.
- `services/searchPath.js`, `postPath.js`: query URL và quay lại an toàn.
- `PostCollection.jsx`, `PostCard.jsx`, `app/AppRoutes.jsx`: tái sử dụng card,
  thông báo kết quả rỗng và route bảo vệ.
- `tests/search.test.js`, `scripts/searchIntegration.cjs`: kiểm thử mới.
- Backend: [SEARCH_PRIVACY_FIX.md](../../docs/backend_docs/SEARCH_PRIVACY_FIX.md).

## Kiểm thử đã chạy

- **193 client tests**, lint và production build pass; 7 tests search mới:
  Unicode/URL, contract/auth/abort, private field stripping, metadata sai,
  retry/dedup, disposed request/query isolation, StrictMode restart và post adapter.
- `npm.cmd run test:search:integration` pass với ba fixture local: guest 401,
  tên/username, loại self/inactive, không trả bio/email/phone, pagination, bài
  PUBLIC/FRIENDS/PRIVATE/self/deleted, cùng timestamp, literal wildcard, unfriend,
  block hai chiều và frontend service/store/LIKE thật. Đã dọn đúng user, hồ sơ,
  token, bài, quan hệ và search log của fixture.
- Friends integration hồi quy pass sau backend fix; không sửa dữ liệu demo/AI.
- **Chưa nghiệm thu browser**: công cụ vẫn báo local browser use bị tắt trong
  Work settings. Không có screenshot hoặc xác nhận desktop/mobile mới.

## Checklist còn lại và giới hạn

Khi bật browser: kiểm tra submit Enter/nút, không request khi đang gõ, tab/query
URL, back/forward/reload/login-return, click hồ sơ/post, quay về đúng query,
tải thêm, thử lại, không kết quả, mobile 390×844 và desktop 1280×900.
Nghiệm thu kèm timeline/post-detail/notifications còn chờ từ các task trước.

Chưa có hashtag, autocomplete hoặc UI lịch sử. Kết quả phụ thuộc quyền ở lúc đọc;
không realtime/cross-tab. Offset có thể dịch khi dữ liệu thay đổi, cần làm mới;
thứ tự bài có post_id làm tie-break nhưng không tạo snapshot giữa các trang.
Chưa khôi phục scroll/page cũ khi quay lại; query/tab được giữ. File uploads vẫn
công khai theo cơ chế backend hiện có.
