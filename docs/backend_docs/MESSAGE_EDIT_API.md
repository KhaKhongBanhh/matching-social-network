# API chỉnh sửa tin nhắn

Các route dưới `/api/v1/conversations` yêu cầu xác thực. Áp dụng migration
`20260015_message_edit_metadata.js` trước khi chạy backend mới. Migration chỉ
thêm `edit_version` (mặc định `0`), `edited_at` và `text_send_hash` (nullable)
vào bảng tin nhắn. Downgrade bỏ metadata/hash và không khôi phục nội dung trước
khi sửa; không dùng downgrade làm cách hoàn tác tin nhắn.

- `PATCH /:id/messages/:messageId`: gửi `{ "content": "Nội dung mới", "expected_version": 0 }`.
  Chỉ người gửi còn quyền ghi và còn thấy tin TEXT trong lịch sử được sửa.
  Trả `200` và DTO cập nhật. Gửi lại đúng nội dung của lần sửa ngay trước đó với
  cùng phiên bản kỳ vọng hoặc gửi nội dung không đổi với phiên bản hiện hành
  trả `200` mà không tạo phiên bản mới. Phiên bản lỗi thời hoặc tin đã thu hồi
  trả `409`. Payload/loại không hợp lệ trả `400`; từ chối quyền ghi với `403`,
  tin ngoài phạm vi đọc/không khả dụng với `404`.
- `GET /:id/messages/state`: `message_ids` là mảng JSON đã mã hóa URL, tối đa 50
  ID. Thêm `versions` là mảng JSON số nguyên tương ứng để chỉ lấy tin có phiên
  bản mới hơn hoặc đã thu hồi. Bỏ `versions` để lấy trạng thái đầy đủ. Tất cả ID
  phải thuộc lịch sử người gọi có thể đọc; block chỉ chặn ghi. Phản hồi no-store.

DTO bổ sung `edit_version` và `edited_at`; DTO thu hồi có nội dung và `edited_at`
bằng null. Hash nội bộ giữ dấu kiểm tra nội dung gửi ban đầu cho chống gửi trùng
và không xuất hiện trong DTO. Không lưu lịch sử các phiên bản chỉnh sửa.

Lưu nội dung và cập nhật preview thông báo hiện có trong cùng transaction; chỉ
phát `conversation_changed` với `kind: "edit"` sau khi commit thay đổi thực.
Không tạo thêm tin/thông báo, đổi thứ tự hộp thư, hoặc sửa unread/receipt. Khóa
chung với thu hồi giúp tin đã thu hồi không xuất hiện lại do một lần lưu đến trễ.
