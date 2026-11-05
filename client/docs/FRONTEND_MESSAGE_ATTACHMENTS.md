# Ảnh và tệp trong chat

> Cập nhật 2026-11-05: các ca browser đã thực hiện và giới hạn còn lại được ghi
> trong [báo cáo nghiệm thu giao diện mới](FRONTEND_MESSAGES_ACCEPTANCE.md).
> Phần xác minh bên dưới giữ lịch sử của mốc triển khai ban đầu.

Ngày 2026-11-05. Nhánh `codex/chat-attachments` từ `2afc7f9`.

## Hành vi

Composer nhận JPEG, PNG, WebP, PDF, tối đa 5 tệp, mỗi tệp 10 MiB. Caption tùy chọn,
tối đa 5.000 Unicode code points. Có preview ảnh, gỡ tệp, trạng thái gửi và lỗi.
Draft File nằm trong RAM theo user/hội thoại, được xóa khi logout. Mất response
khóa payload, cho lookup rồi thử lại cùng mã. Reload mất draft/key chưa xác nhận.

Ảnh tải qua API có Bearer khi đi vào viewport. PDF cần bấm Mở rồi Tải. Tệp được
đọc bằng Blob qua transport/auth refresh chung, object URL được revoke khi unmount.
PDF tải dạng octet-stream. Realtime dùng conversation_changed và REST sync hiện có.

## Backend và dữ liệu

- Migration `20260012_message_media_fingerprint.js` thêm hash payload media.
  Cần chạy trước khi khởi động backend mới. Đã áp dụng DB local.
- POST `/api/v1/conversations/:id/messages/media` dùng FormData với `files`,
  `content`, `client_message_id`. Vẫn trả 201 khi reuse cho tương thích. Client
  cũ có thể bỏ key nhưng không được bảo đảm chống gửi trùng.
- Khóa quyền gửi dùng chung với TEXT/block. Hash gồm caption, thứ tự tệp, tên,
  MIME và SHA-256 byte gốc. Cùng key khác payload trả 409. Unique index hiện có
  dùng chung cho TEXT/media. Chỉ phát realtime khi tạo mới.
- File mới ở `server/private_uploads/messages/`, bị gitignore. API GET
  `/api/v1/conversations/:id/attachments/:attachmentId` kiểm tra active account,
  membership, đúng hội thoại, message chưa thu hồi và sau cleared_at. Block vẫn
  cho đọc lịch sử theo policy hiện có, chặn gửi mới. Danh sách media cùng quyền.
- DTO chỉ trả URL API. Tệp local cũ ở `/uploads/messages/` đọc qua API này.
  Static route chặn cả biến thể encoded/case/trailing dot/space trên Windows.
- Download dùng no-store, nosniff và Content-Disposition attachment. Đường dẫn
  lấy từ DB và resolve giới hạn trong hai thư mục, không nhận đường dẫn từ client.
- Ảnh được giải mã rồi mã hóa lại bằng sharp, giới hạn 20 MP/10.000 px.
  GIF/video giữ loại API cũ, GIF được giải mã, video kiểm tra chữ ký container.
  PDF kiểm tra header/EOF và chỉ tải xuống, chưa có bộ quét malware hoặc parser PDF đầy đủ.
- Lỗi ghi dọn file mới sau khi DB xác nhận file không có chủ. Nếu DB/process/storage
  mất kết nối, cleanup hoãn lại, cần cơ chế dọn orphan vận hành. File đã tải/cached
  từ URL công khai trước thay đổi không thể thu hồi. Attachment URL ngoài server
  giữ trong DB nhưng download API trả 404, chưa nhập nội dung remote vào kho riêng.

## Xác minh

230 client tests và 9 backend message/socket/media tests pass. Media integration dùng
API/DB thật kiểm tra 8 request đồng thời chỉ một tin/tệp, một WebSocket hint,
conflict, quyền guest/outsider/inactive, legacy URLs, clear/recall/list, PDF, mất response sau commit/lookup, retry,
block/history, GROUP removal và rollback dọn file. Fixture đã dọn.
Hồi quy TEXT, realtime, search, notifications và user-profile/timeline pass.

Nghiệm thu browser đang chờ Browser Use được bật. Chưa xác nhận desktop/mobile
cho feature này. Checklist gồm chọn/gỡ/preview/gửi ảnh và PDF hai chiều, GROUP,
reload, URL tệp khi mất quyền, draft khi đổi hội thoại, responsive và lỗi tải lại.
