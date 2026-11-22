# Frontend feed

Mốc `codex/frontend-feed`, kế thừa auth tại `913c3a0`. Dữ liệu thật từ backend Đức,
không thêm dependency, không sửa backend và chưa push/merge. Trạng thái chung xem
[PROJECT_STATUS.md](../../PROJECT_STATUS.md).

## Phạm vi và cách dùng

Chạy PostgreSQL, backend :3000 và Vite :5173 theo [README](../README.md).
Đăng nhập rồi vào `/feed`. Tài khoản local demo tạo opt-in bằng `npm.cmd run demo:auth`;
chi tiết trong [FRONTEND_AUTH.md](FRONTEND_AUTH.md).

- Làm mới hoặc xem thêm bài theo thứ tự backend, dùng cursor thay vì page number.
- Đăng chữ/ảnh/ảnh-only, chọn Công khai/Bạn bè/Chỉ mình tôi. Chữ tối đa 10.000
  code points; tối đa 10 ảnh JPEG/PNG/GIF/WebP, 10 MB/ảnh. Có preview và gỡ ảnh.
- Bài mới chỉ xuất hiện sau response thành công. Draft chỉ xóa khi đăng thành công
  hoặc kết thúc/đổi phiên; giữ trong RAM khi chuyển trang/lỗi phiên tạm thời,
  mất khi reload. Object URL của preview được thu hồi khi gỡ ảnh/unmount.
- Thích/bỏ thích gửi LIKE toggle. Server quyết định `my_reaction` và số đếm;
  không tự cộng trừ theo dữ liệu đoán. Lỗi không xóa cả danh sách.
- Có ảnh lỗi/avatar fallback và Đọc tiếp cho bài dài. Đọc được video đã có trên
  backend qua controls native; composer mốc này chỉ upload ảnh.

Mốc feed này chỉ đọc số bình luận/chia sẻ. Bình luận và trả lời đã được bổ sung
ở mốc kế tiếp: [FRONTEND_COMMENTS.md](FRONTEND_COMMENTS.md). Sửa/xóa bài đã bổ sung
ở [FRONTEND_POST_ACTIONS.md](FRONTEND_POST_ACTIONS.md), kèm backend fix riêng;
nhận định không sửa backend ở đầu tài liệu chỉ áp dụng mốc feed ban đầu.
Chưa có share/save bài, realtime hoặc các loại reaction khác LIKE.

## Cấu trúc và luồng dữ liệu

| File | Vai trò |
| --- | --- |
| `src/features/feed/FeedPage.jsx` | Protected page, một workspace/cache theo user ID, loading/empty/error/load-more |
| `PostComposer.jsx`, `PostCard.jsx`, `feed.css` | Form, preview, bài viết, LIKE và responsive |
| `postService.js` | Endpoint, kiểm tra envelope bài/cursor/reaction |
| `postValidation.js` | Validation độc lập, ghép ảnh không trùng, tạo FormData |
| `feedStore.js` | Phân trang, dedup request/ID, hủy response cũ, create/LIKE/reconcile |
| `draftStore.js`, `feedRuntime.js` | Draft RAM theo user, nối session với API và dọn khi kết thúc phiên |
| `src/services/mediaUrl.js` | Resolve `/uploads` theo API origin, chỉ URL HTTP(S) hợp lệ; dùng chung với Avatar |
| `tests/feed.test.js` | 22 tests cho race, cursor, user isolation, draft, validation, media URL |
| `scripts/feedIntegration.cjs` | HTTP integration local thật, fixture PNG và cleanup scoped |

```text
RequireAuth → FeedPage → feedStore → postService → api/authSession
                                                     ↓
                    localhost:5173/api → Vite → localhost:3000/api
```

| Thao tác | Contract backend |
| --- | --- |
| Feed | `GET /v1/posts/feed?limit=10&cursor=<post_id>` → `data[]`, `meta.has_next`, `meta.next_cursor` |
| Tạo bài | `POST /v1/posts`, FormData `content`, `visibility`, lặp field `media` → `data` bài được enrich |
| Đọc lại bài | `GET /v1/posts/:id` → `data` |
| LIKE toggle | `POST /v1/posts/:id/reactions`, JSON `{type:'LIKE'}` → `action`, `my_reaction`, `reactions_count` |

Transport không gán Content-Type cho FormData. API layer dùng access token/cookie
của session hiện tại. GET hết hạn có thể refresh/retry một lần; thao tác ghi hết
hạn yêu cầu người dùng thử lại sau refresh, không tự replay.

## Xử lý request chồng nhau và lỗi

- Load-more dùng cùng một promise khi bấm liên tiếp; lỗi giữ cursor để retry.
  Merge theo post ID, không đè số cảm xúc vừa thay đổi bằng bản cũ từ trang kế tiếp.
- Refresh hủy trang cũ; response tới muộn không ghi đè danh sách. Bài tạo thành công
  trong lúc initial load đang chạy được giữ. Không refresh khi create/LIKE đang gửi.
- Rời trang/đổi user hủy request của store cũ. React StrictMode mount-cleanup-mount
  không khiến response của lần mount cũ lọt sang state mới.
- Mỗi bài chỉ có một mutation đang gửi. Khi LIKE mất response/timeout/schema sai,
  khóa toggle và cho GET kiểm tra trạng thái trước; 404 bỏ card không còn truy cập.
- Tạo bài không có idempotency key backend. Lỗi mạng giữ draft và nhắc kiểm tra
  feed trước khi gửi lại; frontend không tự retry POST.
- Backend kiểm tra visibility. `/uploads` hiện serve tĩnh công khai: quyền xem bài
  không đồng nghĩa URL ảnh có kiểm soát truy cập. Cần backend xử lý nếu muốn bảo vệ file.

## Kiểm thử và kết quả

Từ thư mục `client/`:

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run test:feed:integration
```

Đã pass ngày 2026-11-02: lint/build, **52/52** unit tests (22 mới cho feed),
integration qua proxy :5173, API :3000 và PostgreSQL :5433. Đổi sang gọi backend
trực tiếp nếu cần:

```powershell
$env:FEED_TEST_API = 'http://localhost:3000/api'
npm.cmd run test:feed:integration
```

Script chỉ nhận HTTP localhost/127.0.0.1, cổng 3000/5173, đường dẫn `/api`;
dùng guard DB development của `authDemo.cjs`. Tạo hai account duy nhất theo UUID,
5 bài của owner, kiểm tra chữ/ảnh/ảnh-only, quyền xem non-friend, cursor limit=2,
LIKE/unlike, đọc lại và deleted 404. PNG tải qua proxy được so byte chính xác.

`finally` xóa **đúng post ID/user ID/account ID mới tạo trong lần chạy**, cùng file
upload của chúng. Xóa posts trước accounts vì `posts.user_id` chưa có FK xuyên
schema; media/reactions cascade theo post ID. Kiểm tra lại số user/post tạm bằng 0.
Không gọi mock:clear, truncate/reset hoặc sửa tài khoản thật. Fixture PNG nhỏ được
giữ tại `tests/fixtures/feed-sample.png` để test thủ công. Nếu tiến trình bị kill
trước finally, dữ liệu tạm có thể còn lại; không dọn theo wildcard toàn DB.

Chrome đã kiểm tra form rỗng, đăng chữ, thích/bỏ thích và reload giữ trạng thái.
Kiểm tra viewport mobile 390px không tràn ngang, sau đó reset viewport.
Luồng tự động chọn file chưa chạy hết vì Chrome extension chưa cho file URL;
không thay đổi quyền extension. HTTP upload và validation MIME/size/count đã pass.
Chọn fixture PNG thủ công để kiểm tra preview/gỡ/chọn lại và bài ảnh qua UI.

Một bài chữ demo do browser test được giữ dưới tài khoản demo local để xem kết quả.
Không có tài khoản/bài của HTTP integration còn lại sau lần chạy thành công.

## Điểm tiếp tục

Bình luận/trả lời đã được triển khai ở nhánh `codex/frontend-comments`; xem tài liệu
mốc đó và `PROJECT_STATUS.md` cho trạng thái hiện tại cùng việc tiếp theo.
