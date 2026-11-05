# Đang nhập trong chat

> Cập nhật 2026-11-05: các ca browser đã thực hiện và giới hạn còn lại được ghi
> trong [báo cáo nghiệm thu giao diện mới](FRONTEND_MESSAGES_ACCEPTANCE.md).
> Phần xác minh bên dưới giữ lịch sử của mốc triển khai ban đầu.

Ngày 2026-11-05. Nhánh `codex/typing-indicators` từ `c44de47`.

## Hành vi

DIRECT có nhãn Đang nhập. GROUP hiển thị tối đa hai tên và số người còn lại,
chỉ đối chiếu ID từ danh sách thành viên đã tải, bỏ chính mình. Slot nhãn giữ
chiều cao, không thay lịch sử/draft/ACK/receipt. aria-live polite chỉ cập nhật khi
danh sách người gõ thay đổi. Nội dung gõ và tên không được truyền trong sự kiện.

Composer chỉ phát khi có onChange văn bản trong tab visible/focus. Throttle
start 1.5 giây, dừng sau 3 giây không gõ hoặc khi xóa hết/gửi/blur/visibilitychange/
rời trang. Khôi phục draft hoặc reconnect không tự phát typing. Socket emit dùng
volatile để không giữ sự kiện chờ kết nối. Disconnect/dispose xóa trạng thái nhận.

## Server và quyền

`typing.socket.js` thay hai handler cũ trong message.socket. Mỗi socket có một
lease ngẫu nhiên, một hội thoại, tự hết hạn 5 giây. Giới hạn một start/giây và một
request đang xử lý. Revision bỏ kết quả start/stop cũ khi đã đổi trạng thái.
Stop/disconnect/timeout dọn lease, không ghi DB hay tạo notification/history.

Mỗi lần phát dùng withAccess xác nhận actor/membership/active/block DIRECT,
rồi đọc lại recipient membership và account active, lọc block hai chiều cả GROUP.
Gửi vào user room, không dựa vào conversation room đã join từ trước. Sự kiện
user_typing/user_stop_typing giữ tên cũ, bổ sung lease_id và expires_in_ms. Payload
chỉ gồm conversation_id, user_id, lease_id, expires_in_ms. Client cũ nhận thêm
fields, client mới tổng hợp nhiều lease cùng user để tab dừng không xóa tab khác.

Các trạng thái đã nhận có thể còn hiện tối đa 5 giây khi mất stop hoặc quyền đổi.
Hệ thống đang chạy single-node như cấu hình realtime hiện tại. Không migration
hoặc dependency mới. Không thay đổi task yêu cầu nhắn tin đang được hoãn.

## Kiểm chứng

244 client tests (5 typing tests), 9 backend message/socket/media tests pass.
Lint/build pass. Typing integration dùng bốn fixture và năm kết nối WebSocket
thật: DIRECT/GROUP, multi-tab, throttle, spoof user/payload bị bỏ, outsider/block/
member removed/inactive không nhận, TTL/disconnect/offline không replay. Fixture dọn.
Realtime, read-status và group creation hồi quy pass. Browser Use vẫn disabled,
chưa nghiệm thu trực quan typing desktop/mobile hoặc thao tác blur/tab bằng UI.
