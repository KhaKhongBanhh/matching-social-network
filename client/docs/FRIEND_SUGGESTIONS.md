# Gợi ý kết bạn

Mở `/friends?tab=suggestions` hoặc chọn **Bạn bè → Gợi ý**.

## Hành vi

- Xếp giảm dần theo số bạn chung, sau đó theo tên và ID để phân trang có thứ tự ổn định khi dữ liệu không đổi.
- Hồ sơ công khai chưa có bạn chung xuất hiện sau, với lý do “Khám phá thêm một người bạn mới”. Không sử dụng dữ liệu Hẹn hò hoặc suy luận sở thích.
- Chỉ gợi ý tài khoản USER đang hoạt động, có hồ sơ PUBLIC (hồ sơ chưa có thiết lập dùng mặc định PUBLIC như chức năng Bạn bè hiện tại).
- Loại chính mình, bạn hiện tại, lời mời PENDING cả hai chiều, chặn cả hai chiều và các gợi ý đã ẩn.
- Không đếm bạn chung có hồ sơ PRIVATE, tài khoản ngừng hoạt động hoặc quan hệ chặn với người xem/ứng viên. Bạn chung có quyền FRIENDS được đếm vì người xem là bạn của họ. Không trả tên hoặc ID bạn chung.
- Nút **Kết bạn** dùng luồng hiện tại: đọc trạng thái quan hệ mới nhất, gửi lời mời, tải lại danh sách. Trường hợp kết quả gửi chưa rõ giữ cơ chế kiểm tra trạng thái hiện có.
- Nút **Ẩn gợi ý** lưu trong PostgreSQL theo người xem; không thông báo cho người bị ẩn, không hủy bạn hoặc lời mời và không phải thao tác chặn. Thử lại cùng yêu cầu là an toàn. Bản đầu chưa có giao diện khôi phục gợi ý đã ẩn.
- Tải 12 người mỗi trang. Sau khi ẩn/gửi lời mời, danh sách tải lại trang đầu để tránh bỏ sót do offset dịch chuyển. Dữ liệu có thể thay đổi giữa hai lần tải; frontend loại trùng ID.
- Có trạng thái tải, lỗi/thử lại, chưa có gợi ý, nút tìm người và giữ focus sau khi ẩn. Hỗ trợ sáng/tối và bố cục điện thoại hiện có.

## API và database

- `GET /api/v1/friends/suggestions?page=1&limit=12`: cần access token, trả `data: [{ user, mutual_friend_count }]` và pagination meta chuẩn.
- `PUT /api/v1/friends/suggestions/:userId/dismiss`: cần access token, trả `data: { target_id }`; idempotent theo cặp người xem/đối tượng.
- Hai route đặt `Cache-Control: private, no-store`.
- Migration `20260030_friend_suggestions.js` tạo `friend.suggestion_dismissals`, khóa chính `(viewer_id, target_id)` và FK cascade tới người dùng. Không sửa dữ liệu cũ.
- Service dùng SQL có tham số, đọc dữ liệu và tổng số trong cùng một statement; thao tác ẩn dùng khóa cặp người dùng giống luồng quan hệ hiện tại.

## Kiểm tra

- `npm run lint`, `npm run build` trong client.
- `node --test tests/friends.test.js tests/friendSuggestions.test.js` và toàn bộ frontend unit tests.
- `server/scripts/friendSuggestionsQA.cjs` chỉ chạy trên DB `friend_suggestions_qa` ở host `friend-suggestions-qa-db`; script chủ động từ chối database khác. Migration, fixture và HTTP auth/validation được kiểm tra trên PostgreSQL thật trong container tạm; không dùng database đang có dữ liệu.
- Công cụ local `.local-run/friend-suggestions/run-qa.ps1` tạo/xóa network và container QA riêng. `.local-run/friend-suggestions/browser-qa.cjs` kiểm tra bản build bằng dữ liệu mô phỏng, chặn mạng ngoài, desktop/mobile sáng/tối, phân trang, ẩn/tải lại/thử lại, gửi lời mời và trạng thái trống. Ảnh ở cùng thư mục.

## Cập nhật môi trường

Cần chạy migration trước khi chạy server mới. Bản VPS được xuất từ `.local-run/team-integration`, vì vậy các file tính năng được đồng bộ vào cả working tree chính và working tree tích hợp. Bộ cài VPS hiện tại đã chạy migration và giữ database/media khi cập nhật; tiếp tục dùng `--email-auth` để giữ đăng ký email trên URL IP. Không reset seed hoặc xóa volume. Tình trạng triển khai và giới hạn kiểm chứng ghi riêng trong `PROJECT_STATUS.md`.

Ngày 04/12/2026 đã triển khai trên VPS và nghiệm thu qua HTTPS bằng hai tài khoản demo: API/UI thật, desktop/mobile, ẩn/lưu PostgreSQL/tải lại và hoàn nguyên bản ghi thử, đăng xuất, guest 401 và các route email tiếp tục mở. Chưa thử gửi lời mời trên VPS trong lượt này (đã đạt QA local), thiết bị cảm ứng thật hoặc đo hiệu năng trên mạng bạn bè lớn. Không có cập nhật realtime giữa các thiết bị cho danh sách gợi ý; dùng Làm mới để lấy trạng thái hiện tại.
