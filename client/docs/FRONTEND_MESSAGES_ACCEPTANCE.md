# Nghiệm thu giao diện Tin nhắn — 2026-11-05

Nhánh `codex/messages-ui-acceptance`, từ `d8d5941`. Nghiệm thu sau thiết kế
Instagram Direct và thanh icon chung, theo plan người dùng đã duyệt.

## Môi trường và phạm vi

- API/Socket.IO local :3000, Vite :5173, PostgreSQL mẫu trên volume riêng hiện có.
- Hai phiên độc lập: ChatGPT in-app browser và Edge, cùng origin localhost nhưng
  cookie/session tách theo trình duyệt. Thêm một tài khoản fixture cho nhóm ba
  người và một tab cùng tài khoản để kiểm tra thu hồi membership trên nhiều tab.
- Desktop 1280×900, mobile viewport 390×844. Dữ liệu thử gồm ba account ngẫu nhiên,
  hai DIRECT, một GROUP được tạo qua UI, và 65 tin cũ cho phân trang.
- Giữ nguyên tài khoản mẫu đang mở ở 127.0.0.1; không lưu thông tin đăng nhập,
  access/refresh token hoặc mật khẩu fixture vào báo cáo/source.

## Kết quả browser

| Ca | Bằng chứng / kết quả |
| --- | --- |
| Gửi/nhận TEXT hai chiều | Tiếng Việt + emoji, Shift+Enter thêm dòng và Enter gửi; tài khoản nhận phản hồi bằng nút Gửi. Mỗi nội dung có đúng một bubble trong lịch sử, draft xóa sau xác nhận |
| Bản nháp theo hội thoại | Chuyển Binh → Chi thấy draft rỗng; quay lại Binh khôi phục đúng draft. Đổi tên GROUP giữ nguyên draft đang soạn |
| Validation | 5.001 emoji báo aria-invalid và khóa gửi; TXT bị từ chối; tạo nhóm mới chọn một người báo cần 2–49 người và giữ lựa chọn |
| Phân trang / anchor | 30 → 60 tin; offset của cùng message từ 255.84375px thành 255.75px. Khi nhận bốn tin mới, offset vẫn 255.75px, hiện nút 4 tin mới; bấm nút về đáy (remaining=0) |
| Media DIRECT | Chọn PNG/PDF, preview/gỡ PNG, gửi PDF riêng rồi PNG; tài khoản còn lại mở PDF và tải thành công, PNG chỉ tải khi vào vùng đọc. Reload mobile còn đúng một bubble ảnh, ảnh tải hoàn chỉnh |
| PDF bytes | SHA-256 file tải xuống khớp fixture gốc: 87f658e982f0b27b00d8b17a854e5568822bfbae6faae9cee07e9d1d093bca7. File tải thử đã dọn |
| Chưa đọc / Đã xem | Ở hộp thư 18 → 19 khi nhận tin, mở hội thoại và focus vùng soạn thì về 18; sender thấy Đã xem. Các tin cũ ngoài vùng đọc không bị đánh dấu cả loạt |
| Typing | DIRECT hiện Đang nhập rồi mất sau clear; GROUP hiện QA An đang nhập. Không đưa nội dung đang gõ vào nhãn |
| GROUP / receipts | Tạo nhóm ba người qua UI mobile, đổi tên đồng bộ sang phiên còn lại. Nhãn 1 người đã xem mở ra đúng tên QA Binh. PNG GROUP nhận và tải được |
| Mất kết nối / retry | Tạm dừng đúng tiến trình API local; hiện offline. Gửi thử giữ nội dung/payload và khóa chỉnh sửa. API khởi động lại, socket tự kết nối; trước retry có 0 bản tin. Kiểm tra lại → Gửi lại cùng tin tạo đúng 1 bản |
| Dialog rời nhóm | Focus mặc định Ở lại nhóm; dialog mobile rộng 358px trong viewport 390px. ADMIN cuối chưa chọn successor thì Xác nhận bị khóa. Escape đóng dialog và giữ bảng thông tin |
| Chuyển quyền / nhiều tab | An chuyển ADMIN cho Binh rồi rời: cả hai tab An về /messages, nhóm biến mất. Binh thấy vai trò ADMIN và đổi tên được, sau đó chuyển quyền cho Chi rồi rời qua UI |
| Thu hồi quyền | An mở lại URL GROUP cũ nhận Hội thoại không khả dụng, không có composer. Chi rời cuối qua API fixture: 0 member, Conversation và lịch sử vẫn tồn tại |
| Responsive / kết thúc | Mobile không tràn ngang, composer đáy 844px. Đã reset viewport, logout các fixture, đóng tab thử; phiên mẫu Nguyen Van Nam vẫn giữ |

## Kiểm thử tự động và sửa cleanup

- 249/249 client unit tests và 9/9 backend message/socket/media tests pass.
- Bảy integration pass: messages, media, realtime, groups, receipts, typing,
  group-management. Bao gồm races/dedup, lost response, quyền truy cập, TTL,
  read receipts, transfer/last member và rollback.
- Phát hiện cleanup cũ bỏ sót notification tham chiếu user fixture đã xóa.
  Bổ sung xóa Notification theo đúng recipient IDs ngẫu nhiên của từng script
  trước khi dọn Account, ở cả bảy integration. Không xóa theo prefix chung hoặc
  xóa notification của tài khoản có sẵn.
- Chạy lại bảy integration sau sửa; đối chiếu toàn bộ số lượng dữ liệu chính với
  baseline trước khi tạo UI fixture. ESLint, Vite build, git diff --check pass.

## Dữ liệu sau dọn

| Bảng/model | Trước | Sau |
| --- | ---: | ---: |
| Account | 22 | 22 |
| User | 20 | 20 |
| Post | 25 | 25 |
| Conversation | 15 | 15 |
| Message | 30 | 30 |
| MessageAttachment | 5 | 5 |
| Friendship | 20 | 20 |
| Notification | 33 | 33 |

Ba file media UI fixture được dọn khỏi private storage; harness/PDF/TXT tạm và
PDF tải xuống đã dọn. Lượt đầu có 34 notification và ba friendship fixture còn
sót; đã xác minh bằng UUID/marker cụ thể của đúng lượt này trước khi dọn. Không
đụng các bản ghi cũ ngoài baseline. Các integration tự dọn fixture riêng sau sửa.

## Giới hạn được giữ rõ

- Đây là viewport trình duyệt; chưa thử bàn phím ảo điện thoại và bộ gõ IME thật.
- Upload tự động trên Edge bị yêu cầu quyền extension đọc file URL. Không đổi
  quyền đó; upload được kiểm tra bằng IAB, Edge nhận ảnh và tải PDF. Chưa thử
  upload từ chiều Edge → IAB bằng browser; API media/group đã có hồi quy.
- Sự kiện download của công cụ Edge timeout mặc dù file thực đã tải. Đã kiểm tra
  file đúng tên, thời điểm, độ dài và SHA-256 trên máy thay cho tín hiệu công cụ.
- Mất kết nối được kiểm tra bằng restart API local; không ngắt mạng hệ điều hành.
  Chưa mô phỏng mất riêng response sau commit ở browser; integration kiểm tra ca đó.
- Last member leave được xác nhận bằng API của Chi; hai lần ADMIN transfer/leave
  được thực hiện qua UI. Không tạo session browser thứ ba cho Chi.
- Không thêm sửa/thu hồi tin nhắn, message requests hoặc gọi thoại/video.
- Chỉ sửa cleanup script, không cần thay code sản phẩm trong lượt nghiệm thu.
  Commit local, chưa push/merge/deploy.

## Ảnh nghiệm thu

Trong visualization session hiện tại:
- `messages-acceptance-mobile.png`: DIRECT có ảnh/PDF sau reload trên mobile.
- `messages-acceptance-group.png`: GROUP có ảnh ở tài khoản nhận desktop.
- `messages-acceptance-transfer.png`: dialog chọn successor trên mobile.
