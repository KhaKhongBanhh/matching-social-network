# Đổi tên và rời nhóm

> Cập nhật 2026-11-05: các ca browser đã thực hiện và giới hạn còn lại được ghi
> trong [báo cáo nghiệm thu giao diện mới](FRONTEND_MESSAGES_ACCEPTANCE.md).
> Phần xác minh bên dưới giữ lịch sử của mốc triển khai ban đầu.

Ngày 2026-11-05, nhánh `codex/group-management` từ `332cbf5`.

## Giao diện

Mở Thành viên nhóm để xem form đổi tên (ADMIN) và nút Rời nhóm. Tên mới cần
1–255 Unicode code points sau trim/NFC, có Lưu/Hủy. Hộp xác nhận rời nhóm có
focus ở nút Ở lại, Escape khi không đang ghi. ADMIN cuối cùng phải chọn một
thành viên khác đang hoạt động nhận quyền nếu nhóm còn người khác. Người cuối
được rời, nhóm/lịch sử/tệp còn giữ trên server nhưng không hiện trong inbox.

Draft tên và người nhận quyền giữ RAM theo user/hội thoại, xóa khi logout/rời
nhóm. Một thao tác một lúc. Kết quả chưa rõ khóa ghi và có Kiểm tra trạng thái
GET. Không tự replay thao tác ghi. Sau rename, GET/metadata mới xác nhận tên sẽ
mở khóa; sau leave, GET 404 xác nhận quyền không còn sẽ chuyển về hộp thư.
Kết quả request cũ sau unmount không điều hướng. Group metadata invalidation
chỉ refresh chi tiết nhóm, giữ lịch sử, vị trí cuộn và draft soạn tin. Sự kiện left dọn draft, blob qua unmount, trạng
thái typing và đưa mọi tab đang mở nhóm của người vừa rời về hộp thư. Bỏ lỡ hint
được phát hiện qua REST sync khi focus/reconnect, sau đó cũng dọn và điều hướng.

## API và transaction

PATCH `/api/v1/conversations/:id/group` nhận name và expected_name tùy chọn.
Actor phải active và ADMIN hiện tại của GROUP. Tên đã đúng thì reuse, không thêm
SYSTEM. expected_name khác tên đang lưu trả 409 để tránh ghi đè từ request cũ.
POST `/:id/leave` nhận successor_id khi cần. Chỉ actor tự rời. Chuyển quyền chỉ
cho ADMIN, người nhận phải còn trong nhóm và account active, không được chọn mình.
Nếu còn ADMIN khác thì không bắt buộc chuyển quyền. Vai trò ADMIN của thành viên
inactive vẫn được tính là ADMIN hiện hữu. Member rời không được tự cấp quyền.

Cả hai khóa Conversation row trước khi đọc membership/role và ghi. SYSTEM,
metadata, chuyển quyền và xóa membership commit hoặc rollback cùng nhau. Hai
ADMIN rời đồng thời khiến thao tác thứ hai phải kiểm tra lại ADMIN cuối. POST
leave lặp sau thành công trả 404, không thêm SYSTEM. Không xóa nhóm hoặc tệp khi
thành viên cuối rời. Không migration/dependency mới.

Sau commit, group hint tới thành viên để tải lại tên/role, left hint chỉ tới các
tab của actor. Socket actor bị socketsLeave khỏi conversation room legacy.
join_conversations kiểm tra quyền và join dưới cùng lock Conversation để không
join lại từ snapshot membership cũ sau khi leave đã commit. REST history/send/
media/receipt và typing kiểm tra membership hiện tại. URL blob/file đã tải xuống
trước đó không thể thu hồi. Side effect best-effort, cấu hình hiện tại single-node.

## Xác minh

249 client tests (5 group management mới), lint/build pass. API/DB/WebSocket
integration bốn user: quyền ADMIN/outsider, concurrent rename/CAS/dedup, lost
responses rename/leave, hai tab nhận left, last ADMIN transfer, last member giữ
data, hai ADMIN rename/leave đồng thời, send-vs-leave race, rollback transfer,
thu hồi history/read/media/send/receipt, legacy room/rejoin và typing pass.
Fixture đã dọn. Realtime, read-status và group creation hồi quy pass.
Browser Use vẫn disabled, chưa nghiệm thu trực quan dialog/focus/desktop/mobile.
