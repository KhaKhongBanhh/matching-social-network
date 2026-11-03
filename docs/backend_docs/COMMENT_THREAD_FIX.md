# Comment actions: atomic thread deletion and safe reads

Mốc 2026-11-03, nhánh `codex/frontend-comment-actions`, kế thừa `bab30d8`.
Phần backend được tách commit khỏi giao diện frontend để review riêng.

## Vấn đề và hành vi mới

Trước đây DELETE comment gốc chỉ đặt `is_deleted` của gốc. Replies còn hoạt động
vẫn vào `comments_count` nhưng GET replies không mở được gốc đã xóa. Tạo reply
đồng thời với DELETE cũng có thể để lại reply còn hoạt động dưới gốc đã xóa.

- Xóa gốc giờ xóa mềm gốc và mọi reply trực tiếp trong cùng transaction.
  Mô hình hiện tại chỉ có hai cấp, reply-to-reply được gắn vào gốc.
- Xóa một reply chỉ xóa reply đó. Không xóa vật lý content/reactions và không sửa
  migrations. Không backfill hoặc tự thay đổi dữ liệu legacy đã xóa từ trước.
- Create/edit/delete/LIKE comment dùng chung row lock của bài viết. Reply tạo
  trước DELETE sẽ bị xóa cùng gốc; tạo sau DELETE bị từ chối. Edit/LIKE kiểm tra
  lại comment và gốc còn hoạt động sau khi lấy lock.
- Kiểm tra visibility, friendship và block trong transaction dùng cùng connection;
  không mượn connection mới khi đang giữ row lock, tránh cạn pool khi nhiều request.
  Notification chạy sau commit, ngoài thời gian giữ lock.
- Update kiểm tra quyền xem bài + quyền chủ comment. Delete giữ quyền chủ comment,
  chủ bài và ADMIN; chủ bài vẫn được moderation comment của người đã chặn.
- Bổ sung GET một comment để đọc lại trạng thái khi response mutation bị mất,
  thay vì quét toàn bộ trang comment/reply. GET kiểm tra bài, gốc và quan hệ chặn.

## API

- `GET /api/v1/comments/:commentId`: cần authenticate, trả comment được enrich
  (author, content, post/parent IDs, likes_count, is_liked, replies_count, timestamps).
  Không có quyền/comment hoặc gốc đã xóa → 404; guest → 401.
- `DELETE /api/v1/comments/:commentId`: quyền như trên. Data thêm
  `parent_comment_id` và `deleted_count` bên cạnh `comment_id`; các client cũ chỉ
  đọc comment_id vẫn tương thích. deleted_count chỉ tính hàng vừa được xóa mềm.
- PUT và POST likes giữ endpoint/envelope cũ. Không có auto-replay hoặc idempotency
  key cho LIKE toggle. Frontend cần GET xác nhận khi kết quả không rõ.

## File thay đổi

- `server/modules/content/services/comment.service.js`: transaction/locks, kiểm tra
  lại comment, cascade soft delete và GET detail.
- `server/modules/content/controllers/comment.controller.js`, `routes/comment.routes.js`:
  GET detail được authenticate như các route comment khác.
- `server/modules/content/helpers/content.helper.js`,
  `server/modules/friend/helpers/friend.helper.js`: nhận options tùy chọn để truyền
  transaction; các call site cũ giữ hành vi mặc định.
- `client/scripts/commentsIntegration.cjs`: mở rộng kiểm thử backend HTTP/DB thật.

## Kiểm chứng

Đã pass `npm.cmd run test:comments:integration` từ client với DB development
localhost:5433, backend :3000, Vite proxy :5173:

- Hai tài khoản riêng: chủ sửa/xóa được, người khác 403; chủ bài moderation được.
- Nội dung trim/Unicode 2.000/rỗng/quá dài, GET detail có author và likes chính xác.
- LIKE/unlike giữ trạng thái qua đọc lại; 24 toggle đồng thời kết thúc với 0 likes,
  không tạo bản ghi trùng hoặc làm cạn pool.
- Xóa reply giữ các reply khác; xóa gốc xóa cả thread; tổng số đếm giảm đúng.
- Hook cố ý throw sau bulk update trong process test: cả gốc/reply được rollback.
- Ba cặp HTTP create-reply/DELETE chạy đồng thời không để lại live orphan reply.
- PRIVATE/FRIENDS non-friend bị chặn; bạn bè xem/LIKE được nhưng không sửa của người
  khác; blocked author bị 404 trên GET/LIKE, chủ bài vẫn có quyền xóa moderation.
- Comment/gốc/bài đã xóa không được GET/edit/create/LIKE; dữ liệu soft delete được
  kiểm tra trực tiếp trong DB.

Script chỉ dùng account UUID mới, DB local được guard, finally xóa đúng fixture và
assert không còn user/post/comment tạm. Không reset DB/tài khoản thật. Đây là kiểm
thử tập trung comment, không thay thế acceptance/stress toàn backend.

Môi trường local đã được khôi phục sau lỗi Docker socket: giữ nguyên socket cũ
trong `%LOCALAPPDATA%/Docker/run.codex-backup-20261103`, Docker tạo lại thư mục run;
không sửa config, xóa image hoặc volume PostgreSQL.
