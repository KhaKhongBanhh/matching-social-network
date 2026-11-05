# Trạng thái Đã xem

> Cập nhật 2026-11-05: các ca browser đã thực hiện và giới hạn còn lại được ghi
> trong [báo cáo nghiệm thu giao diện mới](FRONTEND_MESSAGES_ACCEPTANCE.md).
> Phần xác minh bên dưới giữ lịch sử của mốc triển khai ban đầu.

Ngày 2026-11-05, nhánh `codex/message-read-status` từ `7fbdd2a`.

## Hành vi

DIRECT hiển thị Đã xem dưới tin mình gửi khi có receipt của người nhận. GROUP
hiển thị số thành viên đã xem, mở details xem tên. Chỉ đếm thành viên hiện tại
có account active, loại chính người gửi. Tối đa 50 tên được trả cho mỗi tin,
nhóm legacy lớn hơn hiển thị số người còn lại. Không suy diễn chưa đọc khi API lỗi.
Không có tên/email/phone của người ngoài hội thoại trong DTO.

Luồng ACK viewport/focus/visibility hiện có được giữ. Read status dùng reader
riêng theo user/thread, batch 50 ID các tin mình gửi đã tải. Kết quả cũ bị bỏ khi
đổi batch/dispose. Hint đến trong lúc tải được xếp lịch đọc lại. Lỗi bỏ trạng thái
cũ và có nút retry. Read-status không thay version lịch sử, draft hoặc ACK nên
không tạo vòng lặp sync/ACK. Slot dưới bubble giữ chiều cao khi nhãn xuất hiện.
Hai route MessagesPage được lazy load để giữ bundle chính dưới ngưỡng cảnh báo.

## API và DB

GET `/api/v1/conversations/:id/read-status?message_ids=<JSON array>` cần auth,
tối đa 50 IDs. Cả batch phải thuộc tin do viewer gửi, đúng hội thoại, chưa recall,
sau cleared_at. Áp dụng withAccess: viewer active, membership còn tồn tại, DIRECT
đúng cặp/active hai phía/block. Batch sai quyền trả 404 toàn bộ, block trả 403.
Response gồm message_id, count, readers[{user_id,full_name,read_at}], no-store.
SQL tính count và giới hạn danh sách bằng window functions, giữ timestamp DB.

ACK kiểm tra active actor, unique index(message_id,user_id) bảo vệ nhiều writer.
Migration `20260014_unique_read_receipts.js` đã chạy local, khóa bảng và gộp row
trùng bằng giữ read_at sớm nhất trước khi thêm unique index. Down bỏ index, không
khôi phục các row trùng. Rows lịch sử của người rời nhóm/inactive vẫn giữ trong DB.

Sau commit, hint `read` cho chính người đọc vẫn giữ để đồng bộ unread. Hint mới
`receipts` chỉ gửi tới sender hiện còn trong hội thoại, bỏ DIRECT bị block. Không
chứa tên hoặc message IDs, client đọc lại qua REST. Side effect best-effort, lỗi
không biến ACK đã commit thành lỗi. Reconnect/focus/visible resume tải lại receipt.

## Kiểm thử

239 client tests pass (4 tests mới: batch, late/dispose, invalidation catch-up và
DTO). 9 backend message/socket/media tests pass. Lint và production build pass.
Read-status API/DB/WebSocket integration bốn fixture pass: DIRECT/GROUP, 12 ACK
đồng thời một row/hint, scoped batch/outsider/foreign/clear/recall/block/inactive,
loại thành viên đã rời nhóm, receipt bỏ lỡ cập nhật 0→1 khi reconnect. Fixture dọn.
TEXT, realtime (gồm focus/visibility unit và browser ở mốc trước), group creation
hồi quy pass. Browser Use vẫn disabled trong lượt này. Chưa nghiệm thu trực quan
nhãn DIRECT/GROUP hoặc responsive desktop/mobile. Checklist browser các task
nhóm/media/search/notifications/timeline/post-detail cũng còn chờ.
