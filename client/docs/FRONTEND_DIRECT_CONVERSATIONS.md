# Tin nhắn phần 4 — bắt đầu cuộc trò chuyện

Mốc 2026-11-04, nhánh `codex/frontend-direct-conversations` từ `4d47bf1`.

## Hành vi

Hộp thư rỗng có **Tìm người để nhắn tin** dẫn tới `/friends?tab=search`.
Thẻ trong Bạn bè/Tìm người/lời mời và hồ sơ thành viên có **Nhắn tin** cho các
quan hệ FRIENDS/NONE/REQUEST_SENT/REQUEST_RECEIVED. Không hiện với self, BLOCKED,
UNAVAILABLE hoặc trạng thái chưa rõ; khóa khi quan hệ đang ghi/chưa xác nhận.
Hồ sơ PRIVATE vẫn có thể nhắn tin theo policy backend hiện có, không lộ chi tiết.

Nhấn nút gọi get-or-create DIRECT, hiện Đang mở và khóa submit lặp. Chỉ navigate
`/messages/:id` sau response đúng DIRECT, đúng hai member viewer/target và ID an
toàn. Không dùng cached ID để bỏ qua kiểm tra quyền. Tạo mới mở cuộc chat rỗng;
không tự gửi lời chào, SYSTEM, accept request hoặc đánh dấu đọc. Khi hội thoại
hiển thị, quy tắc visible/focus của phần 3 tiếp tục xử lý read receipts.

Dùng lại đúng ID giữ lịch sử và draft RAM của composer trong cùng tab. Reload
vẫn mất draft theo chính sách chung. Lỗi hiện cạnh nút và giữ trang nguồn; người
dùng bấm lại để thử. Get-or-create theo cặp làm retry an toàn sau response bị mất;
không tự replay POST. Rời trang/logout/đổi user abort request và bỏ response cũ,
không để một request hoàn tất muộn điều hướng người dùng sang nơi khác.

## File chính

- `StartDirectMessageButton.jsx`, `direct-message.css`: action dùng chung/a11y/error.
- `directConversationService.js`: eligibility, request và DTO pair/destination guard.
- `directConversationOpener.js`: single flight, lỗi/retry và lifecycle.
- `FriendsPage.jsx`, `UserProfilePage.jsx`, `MessagesPage.jsx`: các điểm vào.
- `scripts/directConversationIntegration.cjs`, `tests/directConversations.test.js`.
- API/locks/dating writer: `docs/backend_docs/DIRECT_CONVERSATION_OPEN_API.md`.

## Kiểm chứng local

- 224/224 client tests (8 mới): eligibility/self/block, body/DTO, double-click một
  request/một navigation, lỗi quyền, manual retry mất response, route/logout và
  late success/error không ghi sang view hoặc generation mới.
- Lint/build pass. Direct integration gồm 24 request hai chiều, block/create
  đang giữ khóa, rollback, legacy và dating match/open đồng thời pass; hồi quy
  message-send/realtime/friends/user-profile và 5 backend message/socket tests pass.
- In-app browser hai tài khoản ở 127.0.0.1/localhost: từ inbox rỗng → Tìm người →
  Bạn bè → Nhắn tin tạo chat rỗng; người nhận thấy ngay; gửi/nhận hai tin thật.
  Mở lại từ hồ sơ PRIVATE đúng ID và giữ draft; reload chỉ một bản tin.
- Desktop 1280×900 và mobile **đã đo 390×844**: hai phía từ Bạn bè/hồ sơ cùng ID,
  draft mobile còn, card 335px/actions 297px, không tràn ngang; mobile không warn/error.
  Hồ sơ của mình không có nút Nhắn tin.
- C stale card: tạm inactive sau khi danh sách tải, click nhận lỗi 404, giữ nguyên
  trang và nút thử lại; bật lại account fixture rồi thử lại mở chat C thành công.
  DB cuối có đúng hai chat A-B/A-C, lần lượt hai tin/không tin; không chat trùng.
- Đã logout/reset viewport/đóng tab/khôi phục demo và dọn ba account fixture,
  hai chat, tin, notification và friendship; giữ nguyên demo/AI.

Mất response và late-result mô phỏng ở unit/integration; chưa cắt mạng OS trong
browser. Chưa có tạo nhóm từ UI, gửi media, typing, Đã xem của người nhận hoặc UI
message requests. Backend cho người chưa kết bạn mở DIRECT như trước; task này
không đổi policy nhắn tin hoặc hợp nhất lịch sử của các DIRECT legacy trùng.
