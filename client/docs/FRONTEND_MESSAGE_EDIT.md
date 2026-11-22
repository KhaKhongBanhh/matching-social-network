# Chỉnh sửa tin nhắn văn bản

Trong chat cá nhân hoặc nhóm, mở **⋯ → Chỉnh sửa** trên tin văn bản mình đã
gửi. Hộp nhập mở với nội dung hiện tại; **Lưu** khả dụng khi nội dung mới có
1–5.000 ký tự Unicode sau khi bỏ khoảng trắng đầu/cuối và khác bản hiện tại.
**Hủy** hoặc Escape bỏ thay đổi. Tin đã sửa có nhãn **Đã chỉnh sửa** và giữ
giờ gửi ban đầu. Tin ảnh, tệp, hệ thống và tin đã thu hồi không có mục sửa.

Nếu một tab khác lưu trước, hộp sửa giữ bản nháp và hiển thị nội dung mới nhất.
Chọn **Tiếp tục với phiên bản mới** rồi bấm **Lưu** để chủ động áp dụng bản nháp.
Khi kết quả lưu chưa rõ, dùng **Kiểm tra trạng thái** trước khi thử lưu lại.
Bản nháp đang chờ được giữ trong phiên hiện tại; tải lại trang không khôi phục
bản nháp chưa lưu. Thu hồi đóng hộp sửa và loại bỏ nội dung bị thu hồi khỏi UI.

`MessageActions.jsx` dùng chung menu sửa/thu hồi; `MessageEdit.jsx` quản lý hộp
sửa. `threadReader.js` đối chiếu phiên bản của cả các trang cũ đã tải, giữ vị trí
cuộn và ô soạn tin mới. API: [MESSAGE_EDIT_API.md](../../docs/backend_docs/MESSAGE_EDIT_API.md).

Nghiệm thu local 2026-11-06: hai tài khoản trên trình duyệt tích hợp và Edge,
viewport desktop 1280×900 và mobile 390×844. Đã thấy nội dung nhiều dòng và
emoji cập nhật hai bên, giờ gửi giữ nguyên, preview hộp thư cập nhật, người nhận
không có menu trên tin của người khác. Sửa tin cũ trong lịch sử 65 tin giữ nguyên
vị trí cuộn và bản nháp; hai tab sửa cùng lúc giữ bản nháp và yêu cầu chọn phiên
bản mới. Đã thử thu hồi trong lúc sửa và lưu tin nhóm rồi tải lại. Ca mất phản
hồi và kiểm tra trạng thái được xác nhận bằng unit/integration; chưa mô phỏng
ngắt mạng trong trình duyệt hoặc kiểm tra trên điện thoại thật.

Chạy lại: `npm test --prefix client`, `npm run lint --prefix client`,
`npm run build --prefix client`, `npm run test:messages:unit --prefix server`,
`npm run test:edit:integration --prefix client` (cần API/DB local đã migrate).
