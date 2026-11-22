# Sửa, xóa và thích bình luận

Mốc 2026-11-03 trên `codex/frontend-comment-actions`, kế thừa `bab30d8`.
Backend prerequisite ở commit `b694ba4`, chi tiết trong
[COMMENT_THREAD_FIX.md](../../docs/backend_docs/COMMENT_THREAD_FIX.md).

## Cách sử dụng

- Vào `/feed`, mở **Bình luận** dưới bài. Dùng **Thích / Đã thích** cạnh **Trả lời**
  trên từng bình luận/reply; số lượt thích lấy từ server.
- Bình luận của chính mình có menu dấu `…`: **Sửa bình luận** mở editor tại chỗ
  với **Lưu / Hủy**; nội dung sau trim từ 1–2.000 Unicode code points.
- **Xóa bình luận** mở dialog xác nhận. Xóa reply chỉ ẩn reply đó; xóa gốc sẽ ẩn
  gốc và tất cả trả lời trong hội thoại. **Giữ lại** hoặc Escape hủy khi chưa gửi.
- Chỉ cập nhật nội dung/xóa card sau khi API xác nhận. Lỗi giữ bản sửa, hiển thị
  lỗi tại comment. Bản sửa trong RAM tách khỏi composer comment mới, theo user/bài/
  comment ID; logout/kết thúc phiên xóa toàn bộ draft. Reload mất draft chưa lưu.
- Khi mất response/timeout, khóa sửa/xóa/LIKE của comment đó và hiện **Kiểm tra
  bình luận**. GET an toàn xác nhận trạng thái trước khi cho thao tác tiếp;
  không tự replay mutation. Người dùng có thể hủy editor và giữ nguyên text gốc.

Frontend mốc này chỉ hiện menu sửa/xóa cho **chủ comment**. API vẫn hỗ trợ quyền
xóa moderation của chủ bài/ADMIN; chưa có UI moderation cho các vai trò đó.
Hàng Thích và Bình luận của bài viết vẫn nằm cạnh nhau như bố cục đã chốt.

## API và luồng

| Thao tác | Request |
| --- | --- |
| Sửa | `PUT /api/v1/comments/:id`, JSON `content` → comment được enrich |
| Xóa | `DELETE /api/v1/comments/:id` → comment_id, parent_comment_id, deleted_count |
| LIKE toggle | `POST /api/v1/comments/:id/likes` → is_liked, likes_count |
| Xác nhận kết quả chưa rõ | `GET /api/v1/comments/:id` → comment, có kiểm tra quyền |
| Đồng bộ tổng sau xóa | `GET /api/v1/posts/:postId` → comments_count |

```text
Menu/chọn Thích → commentStore → commentService → authSession → API
Sửa/LIKE thành công → patch đúng comment/reply đang hiển thị
Xóa thành công → bỏ comment/thread → tải lại trang 1 + tổng số từ server
Mất response → giữ draft + khóa mutation → GET comment → cập nhật hoặc bỏ card 404
```

Mỗi post có một mutation comment đang gửi, cùng loại/cùng ID dùng chung promise;
thao tác xung đột bị chặn, kể cả gửi comment mới. Reads cũ bị abort và có epoch
guard nên không ghi đè edit/LIKE hoặc khôi phục comment sau xóa. Edit/LIKE giữ
trang đang đọc vì không đổi thứ tự created_at; xóa reset offset và đồng bộ lại
root/reply/tổng từ server, không đoán giảm một khi đã xóa cả hội thoại.

GET comment 404 bỏ comment khỏi cache và đồng bộ danh sách; GET bài 404 bỏ cả bài
khỏi feed. Lỗi đồng bộ tổng không biến thao tác xóa/sửa đã thành công thành lỗi
mutation. Quyền cuối cùng do backend kiểm tra; UI ẩn menu không thay thế phân quyền.

## Các file thay đổi

| File | Nội dung |
| --- | --- |
| `src/features/comments/CommentItem.jsx` | Card tách riêng, menu chủ comment, editor, dialog native, LIKE, lỗi/reconcile |
| `CommentsSection.jsx` | Truyền context cho root/reply, khóa composer khi action đang gửi |
| `commentService.js` | GET/PUT/DELETE/POST likes, validation ID/post/parent và số đếm |
| `commentStore.js` | Mutation coordination, patch/drop thread, chặn stale reads, xác nhận GET |
| `commentDrafts.js` | Draft editor theo comment, clear composer riêng, dọn theo session |
| `comments.css`, `src/components/ui/Icon.jsx` | Menu/editor/modal responsive và icon dấu ba chấm |
| `tests/commentActions.test.js` | 11 tests mutation, stale reads, lock/reconcile, thread/count, draft và contract |
| `scripts/commentsIntegration.cjs` | Integration backend mở rộng ở commit backend |
| `README.md`, `docs/FRONTEND_COMMENTS.md`, `PROJECT_STATUS.md` | Trạng thái, luồng và hướng dẫn hiện tại |

## Kết quả kiểm tra

- **82/82 unit tests pass**: 71 có sẵn + 11 cho comment actions. Bao phủ double
  click, conflict với create, response cũ, lỗi/403/401 retry-required, khóa sau
  timeout, GET reconcile/404, drop thread và tổng số server, edit drafts/session.
- `npm.cmd run lint` và `npm.cmd run build`: pass.
- `npm.cmd run test:comments:integration`: pass trên DB/API/proxy local thật,
  bao gồm permission, GET detail, edit/delete/LIKE, cascade, rollback và concurrency;
  xem tài liệu backend cho phạm vi đầy đủ. Fixture account/rows đã được dọn.
- In-app browser với API thật: tạo một comment + hai replies tạm, chặn edit rỗng,
  lưu nội dung, LIKE/unlike, reload vẫn đúng, hủy sửa và **Giữ lại** không ghi dữ
  liệu; xóa reply làm tổng 6→5, xóa gốc và reply còn lại làm tổng 5→3. Các comment
  có sẵn giữ nguyên; dữ liệu browser tạm được xóa mềm bằng chính giao diện.
- Mobile 390px: editor/menu/dialog vừa màn hình, focus dialog vào **Giữ lại**,
  không tràn ngang; viewport đã reset. Có ảnh kiểm tra desktop và dialog mobile.

Không thay đổi migrations hoặc train/tích hợp AI. Chưa làm realtime, lịch sử edit,
khôi phục comment đã xóa hoặc sửa/xóa bài viết. Backend fix không backfill các
orphan reply đã tồn tại từ trước. Offset pagination vẫn có giới hạn khi người
khác thay đổi dữ liệu đồng thời; dùng nút Làm mới để đồng bộ lại.
