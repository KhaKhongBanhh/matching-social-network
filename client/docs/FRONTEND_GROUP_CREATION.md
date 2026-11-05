# Tạo nhóm chat

> Cập nhật 2026-11-05: các ca browser đã thực hiện và giới hạn còn lại được ghi
> trong [báo cáo nghiệm thu giao diện mới](FRONTEND_MESSAGES_ACCEPTANCE.md).
> Phần xác minh bên dưới giữ lịch sử của mốc triển khai ban đầu.

Ngày 2026-11-05, nhánh `codex/group-chat-creation` từ `a9de388`.

## Phạm vi và hành vi

Hộp thư có link Tạo nhóm tới `/messages/new`, route có guard và lazy loading.
Chọn 2–49 bạn bè, tổng nhóm 3–50 người, tên tùy chọn tối đa 255 Unicode code
points. Có tìm theo tên, phân trang, checkbox, danh sách đã chọn và bỏ chọn.
Sau POST được xác nhận là GROUP đúng tên/thành viên/vai trò, chuyển vào nhóm.
Hội thoại GROUP có danh sách thành viên và nhãn quản trị viên.

Draft tên/lựa chọn/payload giữ RAM theo user khi chuyển trang, xóa khi logout.
Chống bấm lặp. Mất response giữ nguyên payload/key và cho thử lại thủ công.
Rời trang abort request, kết quả cũ không điều hướng hoặc sửa draft mới.
Tên được trim/NFC. Không có auto replay POST. Reload mất yêu cầu chưa xác nhận.

## Backend

Migration `20260013_group_creation_keys.js` thêm client_creation_id và
creation_fingerprint, unique(created_by, client_creation_id). Đã áp dụng DB local.
POST `/api/v1/conversations` với type GROUP, participant_ids, name và
client_creation_id UUID v4. Client cũ có thể bỏ key nhưng không có bảo đảm retry.
HTTP 201 được giữ cho cả create/reuse. Mỗi key thuộc một người tạo, hash tên và
tập ID đã chuẩn hóa. Cùng key khác payload trả 409, cùng payload trả nhóm cũ.

Khóa tất cả User theo thứ tự ID, cùng thứ tự với DIRECT và friend/block writers.
Kiểm tra mọi account active và block hai chiều giữa người tạo với từng người
được thêm. UI chọn bạn bè, API vẫn giữ policy cho phép ID người dùng khác hợp lệ.
Block giữa hai người được thêm không phải điều kiện từ chối của policy hiện có.
Tạo Conversation/membership/DTO trong transaction, creator ADMIN, còn lại MEMBER.
Phát conversation_changed sau commit, đúng một lần khi tạo mới, để inbox thành
viên tải lại. Thử lại không thêm lại người đã bị gỡ khỏi nhóm hoặc đổi metadata.

Nhóm đã có thể gửi TEXT và ảnh/PDF qua các luồng chung. Tác vụ quản trị thành viên,
đổi tên nhóm, rời nhóm và xóa nhóm là các mốc sau.

## Xác minh

- 235 client tests pass, gồm 5 test mới về double submit, mất response/retry,
  dispose/logout, lỗi đã xác định và kiểm tra DTO chính xác.
- Lint và build pass. Trang tạo nhóm có chunk riêng, bundle chính dưới 500 kB.
- `npm.cmd run test:groups:integration` pass API/DB/WebSocket thật với bốn account
  fixture. 12 POST cùng key chỉ một nhóm/hint, owner key scope, conflict, reorder,
  validation/size/duplicate/inactive/block, lost-response sau commit, ba thành viên
  gửi TEXT/ảnh, outsider không xem/tải được, rollback membership. Fixture đã dọn.
- DIRECT (gồm dating race), media (gồm PDF/quyền tải), realtime hồi quy pass.
- Browser Use vẫn báo disabled. Chưa nghiệm thu trực quan desktop/mobile, cả
  nhóm chat và phần media/search/notifications/timeline/post-detail còn tồn.
