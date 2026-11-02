# Bình luận và trả lời trên feed

Mốc `codex/frontend-comments`, kế thừa feed tại `1908776`. Dùng React/CSS/API
client hiện có; không thêm dependency hoặc sửa backend/migrations. Trạng thái
chung ở [PROJECT_STATUS.md](../../PROJECT_STATUS.md).

## Chức năng

- Nút **Bình luận** nằm cùng hàng với **Thích**, hai nút chia đều chiều rộng trên
  desktop/mobile. Bấm để mở/thu gọn panel bên dưới; nhãn giữ ngắn, trạng thái mở
  được biểu thị bằng màu nền và `aria-expanded`. Chỉ gọi API khi mở lần đầu.
- Bình luận gốc hiển thị mới nhất trước; **Xem thêm bình luận** tải trang tiếp.
- **Xem trả lời** tải riêng từng hội thoại, trả lời cũ nhất trước và có tải thêm.
- **Trả lời** chọn người được trả lời, đưa focus về form và hiển thị mục tiêu.
  Có **Hủy trả lời** để quay về bình luận gốc. Reply vào reply gửi về comment gốc
  theo contract backend, nên giao diện luôn có tối đa hai cấp.
- Nội dung sau trim phải có 1–2.000 Unicode code points. Chặn gửi trống/quá dài,
  khóa khi đang gửi; textarea hỗ trợ nhiều dòng và nút gửi riêng.
- API xác nhận thành công mới xóa nội dung/đích trả lời. Lỗi giữ nguyên draft.
  Không render HTML từ nội dung người dùng.
- Draft trong RAM theo user ID + post ID, giữ khi thu gọn/chuyển trang/lỗi phiên
  tạm thời; xóa khi logout/phiên kết thúc/đăng nhập lại. Reload mất draft.
- Tổng bình luận đọc lại từ bài viết, bao gồm cả replies; không lấy `total_items`
  của danh sách gốc làm tổng. Lỗi đồng bộ số đếm có nút thử lại và không coi POST
  đã thành công là thất bại.

Chưa có sửa/xóa/thích bình luận, mention thực sự, ảnh trong bình luận hoặc realtime.

## Code và luồng

| File | Vai trò |
| --- | --- |
| `src/features/comments/CommentsSection.jsx` | Toggle/panel, comment/reply cards, form và trạng thái lỗi/rỗng/loading |
| `commentService.js` | API, validation response đúng bài/parent, metadata phân trang |
| `commentValidation.js` | Trim, nội dung bắt buộc, giới hạn Unicode |
| `commentStore.js` | Danh sách gốc/replies, dedup request/ID, mutation, abort, đồng bộ số đếm |
| `commentDrafts.js` | Draft RAM riêng theo tài khoản/bài, dọn khi kết thúc phiên |
| `comments.css` | Style responsive đồng bộ với feed |
| `src/features/feed/PostCard.jsx`, `FeedPage.jsx` | Gắn panel vào từng bài, truyền user và feed store |
| `src/features/feed/feedRuntime.js` | Service dùng chung, subscription xóa draft theo auth |
| `src/features/feed/feedStore.js` | Cập nhật riêng comments_count và bỏ bài mất quyền; chặn feed response cũ ghi đè |
| `tests/comments.test.js` | 19 tests comment/draft/service và race với feed |
| `scripts/commentsIntegration.cjs` | Kiểm thử API/DB thật, tạo và dọn fixture tạm |

```text
Bình luận → commentStore → commentService.list → GET comments
Trả lời   → chọn parent gốc trong draft → POST comments → comment thật
                                                      ↓
                        tải lại trang 1 và GET bài để đồng bộ tổng
```

| Endpoint | Dùng cho |
| --- | --- |
| `GET /api/v1/posts/:postId/comments?page=1&limit=10` | Bình luận gốc, mới nhất trước |
| `GET /api/v1/comments/:commentId/replies?page=1&limit=10` | Replies, cũ nhất trước |
| `POST /api/v1/posts/:postId/comments` | JSON `content`, tùy chọn `parent_comment_id` là ID gốc |
| `GET /api/v1/posts/:postId` | Đồng bộ `comments_count` từ server |

GET dùng cơ chế refresh/retry có giới hạn của authSession. POST không tự replay.

## Phân trang, request chồng nhau và lỗi

- API dùng offset/page, khác feed cursor. Load-more cùng danh sách dùng chung
  promise; merge theo comment ID. Lỗi tải thêm giữ nguyên trang để retry.
- Khi gửi, hủy các trang/count đang đọc trước thao tác ghi. Sau response xác nhận,
  reset offset về trang 1 để bù việc chính mình chèn thêm bình luận.
- Comment đã xác nhận được giữ riêng đến khi xuất hiện trong trang đọc lại,
  tránh response chậm hoặc lỗi GET làm mất nội dung vừa gửi.
- Với replies cũ nhất trước, reply vừa gửi có thể nằm ngoài các trang đã tải.
  Hiển thị riêng **Trả lời vừa gửi** sau nút tải thêm; khi tải đến ID đó thì gộp
  vào danh sách và bỏ phần riêng, không giả vờ đã tải đủ các trang ở giữa.
- Mỗi bài chỉ gửi một comment/reply tại một thời điểm. Mất response/timeout giữ
  draft và nhắc kiểm tra các bình luận/trả lời trước khi tự gửi lại; backend chưa
  có idempotency key nên không thể tự kết luận request thất bại chưa được lưu.
- GET root hoặc POST/GET bài trả 404 → bỏ bài mất quyền/đã xóa khỏi feed.
  GET replies 404 → báo lỗi hội thoại, không kết luận cả bài đã mất quyền.
- Rời trang/đổi tài khoản abort requests, bỏ response tới muộn. StrictMode
  setup-cleanup-setup hoạt động. Feed refresh cũ không khôi phục bài vừa bị bỏ
  do 404 hoặc ghi đè số bình luận mới; reconcile LIKE chỉ đổi trường reaction.
- Offset pagination vẫn có thể lệch khi người khác thêm/xóa đồng thời. Có dedup
  và **Làm mới bình luận**, chưa có snapshot/cursor backend hoặc realtime.
- Backend lọc bình luận của người bị chặn khi lấy danh sách, nhưng số đếm tổng
  có thể gồm nội dung không hiển thị. UI dùng chữ “bình luận hiển thị” khi rỗng.

## Kiểm tra

Từ `client/`, với PostgreSQL :5433, backend :3000 và Vite :5173 đang chạy:

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run test:comments:integration
```

Đã pass ngày 2026-11-02: **71/71 tests** (52 có sẵn + 19 mới), lint và build.
Integration qua Vite proxy kiểm tra hai user thật, text trim, root/reply pagination,
reply-to-reply flatten, 2.000 emoji hợp lệ, rỗng/quá dài bị chặn, tổng 4 root + 3
reply = 7, bài FRIENDS/PRIVATE không cho non-friend xem/gửi, parent khác bài bị
400 và bài đã xóa trả 404. Muốn gọi backend trực tiếp, đặt `COMMENTS_TEST_API`
thành `http://localhost:3000/api`.

Script chỉ nhận HTTP local :3000/:5173 và dùng guard DB development trong
`authDemo.cjs`. Tạo hai account UUID mới, tắt comment notifications chỉ cho fixture
để không phát sinh tác vụ thông báo nền, tạo bài/comment qua HTTP. Trong finally,
xóa đúng post của các user mới (cascade comments theo post ID), setting tạm và
account; assert user/post/comment của lần chạy còn 0. Không reset DB hoặc thay đổi
tài khoản demo/thật. Tiến trình bị kill trước finally có thể để lại fixture.

Chrome đã kiểm tra form rỗng, tạo một comment + hai replies, mở trang mới vẫn đọc
lại được nội dung/tổng 3, chọn trả lời một reply vẫn hiển thị hai cấp, giữ draft
qua thu gọn/mở lại. Mobile viewport 390px không tràn ngang; đã reset viewport.
Ba nội dung demo được giữ trên bài demo local để người dùng xem giao diện.

Bản sửa bố cục sau mốc comments: lint/build pass, in-app browser xác nhận Thích và
Bình luận cùng hàng, rộng bằng nhau trên desktop/mobile 390px, không tràn ngang;
mở/thu gọn vẫn hoạt động. Chỉ thay đổi composition JSX/CSS, không chạy lại HTTP
integration hoặc bộ 71 unit tests cho bản sửa này.

## Điểm tiếp tục

Đề xuất task sau: sửa/xóa bình luận của chính mình và thích/bỏ thích bình luận,
với quyền từ backend, xác nhận xóa, xử lý request chồng nhau và kiểm thử API thật.
Chỉ triển khai khi người dùng duyệt phạm vi; cập nhật `PROJECT_STATUS.md` sau mốc.
