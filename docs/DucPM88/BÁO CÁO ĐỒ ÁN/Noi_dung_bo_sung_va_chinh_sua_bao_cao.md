# NỘI DUNG BỔ SUNG, VIẾT LẠI VÀ CHUẨN HÓA BÁO CÁO ĐỒ ÁN TỐT NGHIỆP

> **Hướng dẫn sử dụng file này:**
> - Toàn bộ nội dung dưới đây được biên soạn theo văn phong học thuật chuẩn Đồ án tốt nghiệp (PTIT), đã đối chiếu đồng bộ với toàn bộ mã nguồn dự án (`client/`, `server/`, `api-gateway/`, `nginx/`, `ml/`, nhánh `main` và nhánh `feature/nginx-api-gateway`) cùng tệp `AI của Phát.docx`.
> - File này được lưu tách biệt và **không chỉnh sửa trực tiếp** vào `Báo cáo đồ án tốt nghiệp.docx`. Bạn chỉ cần sao chép từng phần vào đúng vị trí tương ứng trong file Word, sau đó:
>   1. Gõ lại các công thức toán bằng công cụ **Insert → Equation** (`Alt + =`) của Word.
>   2. Gắn nhãn tự động (**References → Insert Caption**) theo chuẩn `Bảng <Chương>.<STT>` và `Hình <Chương>.<STT>`.
>   3. Cập nhật lại **Mục lục**, **Danh mục bảng biểu**, và **Danh mục hình ảnh** bằng **Update Field → Update entire table**.

---

## PHẦN 1: CHUẨN HÓA TRANG BÌA VÀ HAI PHIẾU NHẬN XÉT

### 1.1. Nội dung chuẩn cho Trang bìa
```text
HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG
KHOA CÔNG NGHỆ THÔNG TIN 1

[Logo Học viện]

ĐỒ ÁN TỐT NGHIỆP ĐẠI HỌC

XÂY DỰNG HỆ THỐNG GỢI Ý TƯƠNG THÍCH NGƯỜI DÙNG
DỰA TRÊN HỌC MÁY CHO ỨNG DỤNG MẠNG XÃ HỘI

Giảng viên hướng dẫn : TS. Nguyễn Kiều Linh
Sinh viên thực hiện  : Phạm Minh Đức – B22DCDT095
                       Nguyễn Việt Hoàng Hải – B22DCAT108
                       Hoàng Nghĩa Phát – B22DCCN608
Khóa                 : 2022 – 2027
Hệ                   : Đại học Chính quy

Hà Nội, 2026
```

### 1.2. Sửa lỗi trên hai trang Nhận xét, đánh giá, cho điểm
- **Trang Nhận xét (Của giảng viên hướng dẫn):** Đổi dòng ngày tháng thành `Hà Nội, ngày ... tháng ... năm 2026`, giữ chữ ký `CÁN BỘ - GIẢNG VIÊN HƯỚNG DẪN`.
- **Trang Nhận xét (Của giảng viên phản biện):** Đổi dòng ngày tháng thành `Hà Nội, ngày ... tháng ... năm 2026`, và sửa dòng chữ ký từ `CÁN BỘ - GIẢNG VIÊN HƯỚNG DẪN` thành **`CÁN BỘ - GIẢNG VIÊN PHẢN BIỆN`**.

---

## PHẦN 2: BẢNG KÍ HIỆU VÀ THUẬT NGỮ CHUẨN

*(Thay thế hoàn toàn Bảng Kí hiệu và thuật ngữ cũ trong báo cáo — đã loại bỏ `Django`, chuẩn hóa lại 3 cột rõ ràng và bổ sung đầy đủ thuật ngữ cốt lõi của hệ thống và phần AI của Phát.)*

| STT | Kí hiệu / Thuật ngữ | Tên đầy đủ / Thuật ngữ gốc | Ý nghĩa trong đồ án |
| :-: | :--- | :--- | :--- |
| 1 | AI | Artificial Intelligence | Trí tuệ nhân tạo; trong đồ án gồm 3 mô hình học sâu và tầng Hybrid GraphRAG phục vụ kiểm duyệt, đánh giá độ tin cậy và gợi ý tương thích. |
| 2 | API | Application Programming Interface | Giao diện lập trình ứng dụng cho phép giao tiếp chuẩn hóa giữa Frontend, API Gateway, Core Backend và AI Service. |
| 3 | Cache-Aside | Cache-Aside Pattern | Chiến lược dùng bộ nhớ đệm (Redis): đọc ưu tiên từ cache, nếu thiếu (MISS) mới truy vấn CSDL rồi nạp lại vào cache và chủ động xóa đệm khi ghi dữ liệu. |
| 4 | CORS | Cross-Origin Resource Sharing | Cơ chế kiểm soát quyền truy cập tài nguyên chéo nguồn giữa trình duyệt và máy chủ API. |
| 5 | CRUD | Create, Read, Update, Delete | Bốn thao tác cơ bản quản lý vòng đời dữ liệu (Tạo, Đọc, Cập nhật, Xóa). |
| 6 | E5 (Multilingual-E5) | Multilingual EmbEddings from bidirEctional Encoder rEpresentations | Mô hình mã hóa câu đa ngôn ngữ ánh xạ tiểu sử và sở thích tiếng Việt thành vector ngữ nghĩa 384 chiều để tính độ tương đồng Cosine. |
| 7 | Fine-tuning | Model Fine-tuning | Quá trình tinh chỉnh tiếp trọng số của mô hình tiền huấn luyện (như PhoBERT) trên tập dữ liệu chuyên biệt có gán nhãn. |
| 8 | GraphRAG | Graph Retrieval-Augmented Generation | Kỹ thuật truy xuất ngữ cảnh đa bước từ cơ sở dữ liệu đồ thị tri thức (Neo4j) kết hợp mô hình ngữ nghĩa để xếp hạng và sinh lời giải thích có căn cứ. |
| 9 | HTTP / HTTPS | Hypertext Transfer Protocol (Secure) | Giao thức truyền tải siêu văn bản giữa client và server; HTTPS bổ sung tầng mã hóa TLS/SSL bảo vệ dữ liệu trên đường truyền. |
| 10 | Idempotency Key | Khóa chống trùng lặp yêu cầu | Mã định danh phía client (`client_message_id`, `client_creation_id`) kết hợp mã băm nội dung giúp chống gửi lặp tin nhắn hoặc tạo trùng hội thoại khi mạng chập chờn. |
| 11 | INT8 Quantization | 8-bit Integer Quantization | Kỹ thuật lượng tử hóa trọng số mô hình từ số thực 32-bit sang số nguyên 8-bit nhằm giảm dung lượng (~4 lần) và tăng tốc suy luận trên CPU. |
| 12 | JWT | JSON Web Token | Chuẩn mã thông báo gọn nhẹ có chữ ký số (HS256) dùng để xác thực phiên đăng nhập (Access Token và Refresh Token). |
| 13 | KG / Knowledge Graph | Đồ thị tri thức | Mô hình biểu diễn dữ liệu dưới dạng các nút thực thể (Node) và cạnh quan hệ (Relationship) mang thuộc tính. |
| 14 | NDCG@K | Normalized Discounted Cumulative Gain at K | Chỉ số chuẩn hóa đánh giá chất lượng xếp hạng top K gợi ý, ưu tiên cao hơn khi hồ sơ phù hợp xuất hiện ở các vị trí đầu tiên. |
| 15 | Neo4j | Neo4j Graph Database | Hệ quản trị cơ sở dữ liệu đồ thị lưu trữ mạng lưới người dùng, sở thích, thành phố, mục tiêu hẹn hò, bài viết và hashtag phục vụ truy vấn đa bước bằng ngôn ngữ Cypher. |
| 16 | NLP | Natural Language Processing | Xử lý ngôn ngữ tự nhiên; trong đồ án tập trung xử lý văn bản mạng xã hội và tin nhắn tiếng Việt. |
| 17 | ONNX | Open Neural Network Exchange | Định dạng chuẩn mở biểu diễn mô hình học sâu, cho phép chạy suy luận tối ưu trên CPU thông qua ONNX Runtime. |
| 18 | ORM | Object-Relational Mapping | Kỹ thuật ánh xạ giữa đối tượng lập trình và bảng quan hệ trong PostgreSQL (sử dụng Sequelize ORM). |
| 19 | PhoBERT | Pre-trained Language Model for Vietnamese | Mô hình ngôn ngữ Transformer (kiến trúc RoBERTa) tiền huấn luyện chuyên biệt cho tiếng Việt, làm nền tảng cho Mô hình 1 và Mô hình 2. |
| 20 | Precision@K | Độ chính xác tại top K | Tỷ lệ hồ sơ thực sự phù hợp (nhãn 2) nằm trong K vị trí đề xuất đầu tiên của hệ thống gợi ý. |
| 21 | PyTorch | PyTorch Deep Learning Framework | Thư viện học sâu mã nguồn mở dùng để huấn luyện, tinh chỉnh và vận hành các mô hình PhoBERT. |
| 22 | Rate Limiting | Giới hạn tần suất yêu cầu | Cơ chế bảo vệ tại API Gateway (lưu bộ đếm trên Redis) nhằm chặn tấn công dò mật khẩu (brute-force) và spam yêu cầu. |
| 23 | RBAC | Role-Based Access Control | Cơ chế phân quyền dựa trên vai trò (`USER`, `ADMIN`) và tập quyền quản trị chi tiết (7 quyền trong `AdminProfile`). |
| 24 | REST / RESTful | Representational State Transfer | Kiến trúc thiết kế API dựa trên tài nguyên và các phương thức HTTP chuẩn (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`). |
| 25 | SPA | Single-Page Application | Ứng dụng web đơn trang (xây dựng bằng React 19 và Vite) giúp chuyển trang mượt mà không cần tải lại toàn bộ tài liệu HTML. |
| 26 | UIT-ViCTSD | UIT Vietnamese Constructive and Toxic Speech Detection | Bộ dữ liệu bình luận tiếng Việt gán nhãn tính xây dựng và tính độc hại phục vụ nghiên cứu bài toán kiểm duyệt văn bản. |
| 27 | UIT-VSMEC | UIT Vietnamese Social Media Emotion Corpus | Bộ dữ liệu chuẩn gồm 6.927 bình luận mạng xã hội tiếng Việt gán nhãn 7 cảm xúc dùng huấn luyện và kiểm thử Mô hình 2. |
| 28 | Vector Embedding | Biểu diễn vector ngữ nghĩa | Biểu diễn văn bản hoặc hồ sơ người dùng dưới dạng vector số thực nhiều chiều (384 chiều ở E5, 768 chiều ở PhoBERT) sao cho các nội dung đồng nghĩa nằm gần nhau. |
| 29 | ViHSD | Vietnamese Hate Speech Detection Dataset | Bộ dữ liệu chuẩn tiếng Việt cho bài toán phân loại 3 lớp ngôn từ trên mạng xã hội (`CLEAN`, `OFFENSIVE`, `HATE`). |
| 30 | VPS | Virtual Private Server | Máy chủ riêng ảo chạy hệ điều hành Ubuntu 24.04.1 LTS dùng để triển khai hệ thống qua Docker Compose và HTTPS. |
| 31 | WebRTC | Web Real-Time Communication | Chuẩn giao tiếp thời gian thực ngang hàng (P2P) trực tiếp giữa các trình duyệt cho chức năng gọi thoại và gọi video. |
| 32 | WebSocket / WSS | WebSocket Protocol (Secure) | Giao thức truyền thông song công thời gian thực trên kết nối TCP bền vững (triển khai qua Socket.IO) phục vụ nhắn tin, thông báo và báo hiệu cuộc gọi. |

---

## PHẦN 3: ĐOẠN MỞ ĐẦU CỦA TỪNG CHƯƠNG (CHƯƠNG 1 → CHƯƠNG 4)

*(Đặt ngay dưới tiêu đề mỗi chương và ngay trước mục X.1 tương ứng.)*

### 3.1. Mở đầu Chương 1: Cơ sở lý thuyết
> Chương này trình bày các nền tảng lý thuyết và cơ sở công nghệ làm tiền đề cho toàn bộ quá trình phân tích, thiết kế và cài đặt hệ thống mạng xã hội tích hợp tính năng hẹn hò. Cụ thể, nội dung chương bao gồm bốn phần chính: khái quát lý thuyết về ứng dụng mạng xã hội; khung lý thuyết ghép đôi gắn với phân tích hành vi, đánh giá độ tin cậy, cá nhân hóa và yêu cầu pháp lý về bảo vệ dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP; cơ sở lý thuyết về tập công nghệ phát triển phần mềm được sử dụng trong dự án (Frontend, Backend, cơ sở dữ liệu quan hệ, bộ nhớ đệm, cơ sở dữ liệu đồ thị và hạ tầng container); và cơ sở lý thuyết cùng mô hình toán học của hệ thống trí tuệ nhân tạo hợp nhất phục vụ kiểm duyệt an toàn giao tiếp, đánh giá cảm xúc – điểm tín nhiệm và gợi ý tương thích có giải thích.

### 3.2. Mở đầu Chương 2: Phân tích yêu cầu và thiết kế hệ thống
> Trên cơ sở các nền tảng lý thuyết đã trình bày ở Chương 1, Chương 2 tập trung phân tích bài toán thực tế và xây dựng bản thiết kế kỹ thuật chi tiết cho hệ thống. Nội dung chương đi từ khảo sát tổng quan thị trường mạng xã hội kết hợp hẹn hò trên thế giới và tại Việt Nam, đối chiếu các sản phẩm tiêu biểu (Tinder, Facebook Dating) và tổng hợp kết quả phỏng vấn 100 sinh viên để xác định phạm vi bài toán; tiếp đó trình bày đặc tả yêu cầu chức năng theo hai nhóm tác nhân (Người dùng và Quản trị viên), các yêu cầu phi chức năng về bảo mật và hiệu năng; và cuối cùng hoàn thiện bộ tài liệu thiết kế hệ thống gồm biểu đồ ca sử dụng (Use Case) cùng kịch bản chuẩn/ngoại lệ, biểu đồ lớp thực thể, thiết kế cơ sở dữ liệu quan hệ PostgreSQL và đồ thị tri thức Neo4j, cũng như các biểu đồ tuần tự mô tả tương tác giữa các thành phần.

### 3.3. Mở đầu Chương 3: Cài đặt và kiểm thử hệ thống
> Chương 3 trình bày chi tiết quá trình hiện thực hóa bản thiết kế ở Chương 2 thành sản phẩm phần mềm hoàn chỉnh và các kết quả kiểm chứng thực nghiệm trên môi trường triển khai. Trước hết, chương mô tả kiến trúc cài đặt tổng thể gồm 8 container Docker, cơ chế bảo đảm tính nhất quán dữ liệu, cách tích hợp hệ thống AI hợp nhất (Unified AI & Hybrid GraphRAG Hub) và môi trường triển khai thực tế trên máy chủ VPS hỗ trợ HTTPS. Tiếp theo, chương minh họa các giao diện và luồng chức năng chính đã xây dựng cho cả Người dùng cuối và Quản trị viên, trước khi trình bày đầy đủ kết quả kiểm thử đa tầng bao gồm kiểm thử đơn vị, kiểm thử tích hợp nghiệp vụ, kiểm thử hiệu năng – bảo mật và thực nghiệm đánh giá định lượng toàn bộ các mô hình trí tuệ nhân tạo.

### 3.4. Mở đầu Chương 4: Kết luận và hướng phát triển
> Chương cuối cùng tổng kết toàn diện những kết quả khoa học và kỹ thuật mà nhóm nghiên cứu đã đạt được so với mục tiêu đề ra ở phần mở đầu, từ hoàn thiện nền tảng mạng xã hội tích hợp hẹn hò, phân hệ quản trị kiểm duyệt đến triển khai hệ thống AI hợp nhất tự chủ nội bộ. Bên cạnh đó, chương thẳng thắn đánh giá các hạn chế còn tồn tại về dữ liệu thực tế, mô hình học máy, hạ tầng mở rộng và điều kiện kiểm thử, qua đó đề xuất lộ trình phát triển cụ thể nhằm nâng cao độ chính xác, tính an toàn và khả năng vận hành ở quy mô lớn trong tương lai.

---

## PHẦN 4: CÁC ĐOẠN CẦN SỬA CỤC BỘ Ở CHƯƠNG 2 & CHƯƠNG 3 ĐỂ KHỚP 100% VỚI CODEBASE

### 4.1. Hoàn thiện câu bị đứt tại Mục 2.2.2(l) — Xem thông báo
*(Thay thế đoạn cuối đang bị cắt cụt ở Mục 2.2.2l)*
> Thông báo chưa được xem và đã được xem cần có dấu hiệu phân biệt trực quan kèm bộ đếm số thông báo chưa đọc trên thanh điều hướng. Khi người dùng mở một thông báo, hệ thống tự động đánh dấu trạng thái đã đọc, cập nhật bộ đếm và chuyển hướng người dùng đến nội dung hoặc chức năng tương ứng (chi tiết bài viết, danh sách lời mời kết bạn, phòng trò chuyện hoặc khu vực hẹn hò).

### 4.2. Viết lại Mục 2.3.1(e) — Thay "MinIO" bằng cơ chế Bảo mật tệp tin thực tế
*(Thay thế hoàn toàn Mục 2.3.1e cũ đang ghi sai về MinIO)*
> **e) Bảo mật tệp tin và dữ liệu đa phương tiện (Media Storage)**
>
> Hệ thống kiểm soát chặt chẽ toàn bộ tệp đa phương tiện người dùng tải lên (ảnh đại diện, ảnh bìa, ảnh bài viết, câu chuyện 24 giờ, ảnh/video hẹn hò và tệp đính kèm tin nhắn) thông qua nhiều lớp bảo vệ tại tầng máy chủ ứng dụng và tầng lưu trữ (Docker Volume `uploads_data`):
> - **Kiểm tra định dạng và giới hạn dung lượng:** Chỉ chấp nhận các định dạng tệp hợp lệ theo danh sách cho phép (`JPEG`, `PNG`, `GIF`, `WebP` cho hình ảnh; `MP4`, `MPEG`, `MOV` cho video; cùng các định dạng tài liệu an toàn cho tin nhắn), áp dụng giới hạn dung lượng tối đa 5 MB đối với ảnh đại diện/ảnh bìa và 10 MB đối với media bài viết, hồ sơ hẹn hò và tệp đính kèm tin nhắn (tổng kích thước thân yêu cầu tại Nginx giới hạn ở 25 MB).
> - **Phân tách vùng truy cập công khai và riêng tư:** Thư mục tệp đính kèm tin nhắn (`/uploads/messages`) và media hẹn hò (`/uploads/dating`) bị chặn truy cập tĩnh trực tiếp ở mức máy chủ web (trả HTTP 404 kèm `Cache-Control: no-store`); người dùng chỉ có thể tải các tệp này thông qua API được bảo vệ sau khi hệ thống xác minh quyền thành viên hội thoại hoặc quyền xem hồ sơ hợp lệ. Đối với ảnh bài viết (`/uploads/posts`), máy chủ xác thực bản ghi `PostMedia` còn tồn tại trước khi phục vụ và thiết lập `Cache-Control: private, no-store`.
> - **Phòng chống tấn công truy cập thư mục trái phép (Path Traversal):** Mọi thao tác đọc và xóa tệp trên ổ đĩa đều chuẩn hóa đường dẫn chuẩn POSIX và kiểm tra ràng buộc đường dẫn thực phải nằm hoàn toàn bên trong thư mục gốc `UPLOAD_ROOT`.

### 4.3. Viết lại Mục 3.1.2(c) — Nhất quán dữ liệu với Redis đúng thực tế mã nguồn
*(Thay thế đoạn Mục 3.1.2c cũ đang ghi sai về "bảng tin 5 phút")*
> **c) Duy trì nhất quán giữa cơ sở dữ liệu chính và bộ nhớ đệm Redis**
>
> Hệ thống sử dụng Redis 7 theo chiến lược Cache-Aside kết hợp cơ chế lưu trạng thái phân tán nhằm giảm tải truy vấn trực tiếp xuống PostgreSQL ở các điểm nóng truy cập cao:
> - **Lưu đệm hồ sơ cá nhân (`account.controller.js`):** Thông tin tài khoản đang đăng nhập (`cache:profile:me:*`) được lưu đệm với thời gian sống (TTL) **120 giây (2 phút)** và hồ sơ thành viên khác (`cache:profile:user:*`) có TTL **180 giây (3 phút)**. Ngay khi người dùng cập nhật hồ sơ, ảnh đại diện hoặc ảnh bìa thành công trên PostgreSQL, tầng điều khiển chủ động gọi `cache.delPattern` để xóa các khóa đệm liên quan, hạn chế hiển thị dữ liệu cũ.
> - **Lưu đệm bộ đếm thông báo chưa đọc (`notification.controller.js` & `notification.service.js`):** Khóa `cache:unread:<userId>` được lưu đệm với TTL **15 giây** để giảm áp lực truy vấn lặp khi người dùng chuyển trang. Mọi sự kiện phát sinh thông báo mới hoặc thao tác đánh dấu đã đọc đều gọi ngay `cache.del` để đồng bộ bộ đếm tức thời.
> - **Giới hạn tần suất phân tán tại API Gateway (`api-gateway/index.js`):** Redis lưu các bộ đếm rate limiting theo địa chỉ IP thực (`X-Forwarded-For`) với ba chính sách: `rl:general:` (tối đa 300 yêu cầu / 15 phút cho toàn bộ `/api`), `rl:auth:` (tối đa 5 yêu cầu / 1 phút cho các tuyến đăng nhập, đăng ký, quên mật khẩu) và `rl:test:` phục vụ kiểm chứng nhanh.
> - **Chống lưu đệm sai lệch ở trình duyệt đối với dữ liệu nhạy cảm quyền riêng tư:** Các tuyến dễ thay đổi quyền truy cập tức thời như chi tiết bài viết, danh sách bài viết đã lưu, danh sách người bày tỏ cảm xúc, khu vực hẹn hò và toàn bộ phân hệ quản trị (`/api/v1/admin/*`) đều không lưu đệm dài hạn trên Redis và gắn tiêu đề HTTP `Cache-Control: private, no-store`. Riêng bảng tin (Newsfeed) truy vấn trực tiếp PostgreSQL theo phân trang con trỏ (cursor-based pagination) có chỉ mục để bảo đảm tính tức thời của quyền riêng tư (`PUBLIC` / `FRIENDS` / `PRIVATE`) và trạng thái chặn giữa hai tài khoản.

### 4.4. Thuyết minh bổ sung cho Mục 3.1.1 — Sơ đồ kiến trúc hệ thống (8 container Docker)
*(Chèn ngay sau hình Sơ đồ kiến trúc đã vẽ lại ở Mục 3.1.1)*
> Toàn bộ hệ thống được tổ chức theo kiến trúc phân lớp và đóng gói thành **8 container Docker** giao tiếp qua mạng nội bộ `msn_network` (Bảng 3.1):
> 1. **Tầng cổng vào duy nhất (Nginx Ingress — `msn_nginx`, cổng `80/443`):** Đóng vai trò reverse proxy tiếp nhận mọi truy cập HTTPS/WSS từ trình duyệt, thực hiện nén Gzip, gắn các tiêu đề bảo mật HTTP (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) và định tuyến lưu lượng: giao diện tĩnh `/` tới `msn_client`, yêu cầu REST `/api/*` tới `msn_api_gateway`, kết nối thời gian thực `/socket.io/*` và media tĩnh `/uploads/*` tới `msn_server`.
> 2. **Tầng giao diện người dùng (`msn_client`):** Ứng dụng đơn trang (SPA) xây dựng bằng React 19 và Vite, áp dụng chia nhỏ gói tải theo nhu cầu (`React.lazy` & `Suspense`) cho các phân hệ lớn (Tin nhắn, Hẹn hò, Cài đặt, Quản trị, Bài viết đã lưu).
> 3. **Tầng API Gateway (`msn_api_gateway`, cổng nội bộ `8000`):** Kiểm soát tập trung toàn bộ lưu lượng `/api/*`, thực hiện xác thực chữ ký JWT, gán mã truy vết `X-Request-Id` để giám sát log và áp dụng giới hạn tần suất (Rate Limiting) dựa trên Redis 7.
> 4. **Tầng máy chủ lõi phân mô-đun (`msn_server`, cổng nội bộ `3000`):** Xây dựng trên Node.js và Express 5 theo kiến trúc Modular Monolith gồm các phân hệ độc lập (`account`, `auth`, `friend`, `content`, `conversation`, `dating`, `notification`, `search`, `settings`, `admin`, `reports`, `ai_data`), tích hợp Socket.IO cho giao tiếp thời gian thực và báo hiệu WebRTC.
> 5. **Tầng trí tuệ nhân tạo hợp nhất (`msn_ai_service`, cổng nội bộ `5001`):** Microservice Python FastAPI vận hành đồng thời 3 mô hình học sâu tự chủ nội bộ (PhoBERT Chat Moderation, PhoBERT Emotion & Trust, Multilingual-E5 ONNX INT8) cùng động cơ Hybrid GraphRAG.
> 6. **Tầng lưu trữ đa mô hình:** **PostgreSQL 16** (`msn_postgres`) lưu trữ bền vững 72 bảng dữ liệu nghiệp vụ phân tách theo 9 schema; **Redis 7** (`msn_redis`) làm bộ nhớ đệm và kho đếm rate limiting; **Neo4j 5 Community** (`msn_neo4j`, cổng nội bộ `7474/7687`) lưu đồ thị tri thức xã hội phục vụ truy vấn đa bước và điểm tín nhiệm; và **Docker Volume `uploads_data`** lưu trữ tệp đa phương tiện.

**Bảng 3.1. Danh sách các dịch vụ container trong kiến trúc triển khai Docker Compose**

| STT | Tên Container | Công nghệ nền tảng | Cổng (Nội bộ / Công khai) | Vai trò chính trong hệ thống |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `msn_nginx` | Nginx | `80`, `443` (Công khai) | Cổng vào duy nhất (Reverse Proxy), HTTPS/WSS, nén Gzip, định tuyến tĩnh/API/Socket |
| 2 | `msn_client` | React 19 + Vite + Nginx | `80` (Nội bộ) | Phục vụ giao diện web SPA (Mạng xã hội, Hẹn hò, Chat/Call, Cài đặt AI, Quản trị) |
| 3 | `msn_api_gateway` | Node.js + Express | `8000` (Nội bộ) | Kiểm tra JWT tập trung, sinh `X-Request-Id`, giới hạn tần suất (Rate Limiting) trên Redis |
| 4 | `msn_server` | Node.js + Express 5 + Socket.IO | `3000` (Nội bộ) | Xử lý toàn bộ logic nghiệp vụ REST API (`/api/v1/*`), Socket.IO realtime và báo hiệu WebRTC |
| 5 | `msn_postgres` | PostgreSQL 16 Alpine | `5432` (Nội bộ) | Cơ sở dữ liệu quan hệ chính (9 schema, 72 bảng nghiệp vụ, 58 Sequelize models) |
| 6 | `msn_redis` | Redis 7 Alpine (AOF) | `6379` (Nội bộ) | Bộ nhớ đệm (Cache-Aside hồ sơ, bộ đếm chưa đọc) và lưu bộ đếm Rate Limit phân tán |
| 7 | `msn_ai_service` | Python + FastAPI + PyTorch + ONNX | `5001` (Nội bộ) | Unified AI & Hybrid GraphRAG Hub (kiểm duyệt chat, phân tích cảm xúc, embedding E5, RAG) |
| 8 | `msn_neo4j` | Neo4j 5 Community | `7474`, `7687` (Nội bộ) | Cơ sở dữ liệu đồ thị lưu mạng lưới xã hội (6 loại nút, 10 loại quan hệ) và Trust Score |

---

## PHẦN 5: MỤC 2.5. KẾT CHƯƠNG (CHƯƠNG 2)

> Chương 2 đã hoàn thành quá trình phân tích bài toán và thiết kế tổng thể cho hệ thống mạng xã hội tích hợp hẹn hò có hỗ trợ trí tuệ nhân tạo. Từ dữ liệu khảo sát thị trường toàn cầu, thị trường Việt Nam, đối chiếu đặc điểm của Tinder và Facebook Dating cùng kết quả phỏng vấn 100 sinh viên, nhóm đã xác định rõ hai nhóm tác nhân chính (Người dùng và Quản trị viên), đặc tả đầy đủ các yêu cầu chức năng cốt lõi (mạng xã hội, tương tác bài viết, câu chuyện 24 giờ, kết bạn, nhắn tin – gọi thoại/video thời gian thực, hẹn hò gợi ý tương thích, quản lý quyền dữ liệu AI, báo cáo – khiếu nại và quản trị kiểm duyệt) cũng như các yêu cầu phi chức năng về xác thực JWT, phân quyền RBAC, mã hóa đường truyền HTTPS/WSS, bảo mật tệp đa phương tiện và hiệu năng phản hồi. Trên nền tảng đó, bộ hồ sơ thiết kế kỹ thuật đã được hoàn thiện đồng bộ gồm biểu đồ ca sử dụng kèm bảng đặc tả kịch bản chuẩn và ngoại lệ, biểu đồ lớp thực thể, lược đồ cơ sở dữ liệu quan hệ PostgreSQL với 72 bảng phân tách theo 9 schema nghiệp vụ kết hợp mô hình đồ thị tri thức Neo4j 5, và hệ thống biểu đồ tuần tự chi tiết cho từng luồng chức năng trọng tâm. Toàn bộ kết quả thiết kế này là cơ sở trực tiếp để nhóm tiến hành cài đặt, triển khai và kiểm thử hệ thống trong Chương 3.

---

## PHẦN 6: MỤC 3.4. KIỂM THỬ VÀ ĐÁNH GIÁ HỆ THỐNG (CHƯƠNG 3)

*(Chèn ngay sau Mục 3.3 Giao diện và chức năng)*

### 3.4. Kiểm thử và đánh giá hệ thống

#### 3.4.1. Chiến lược và phạm vi kiểm thử
Để bảo đảm tính đúng đắn của logic nghiệp vụ, an toàn bảo mật, sự ổn định khi xử lý đồng thời và chất lượng thực tế của các mô hình học máy, nhóm áp dụng chiến lược kiểm thử đa tầng gồm bốn cấp độ độc lập:
1. **Kiểm thử đơn vị (Unit Testing):** Kiểm tra cô lập các hàm xử lý dữ liệu, bộ kiểm tra hợp lệ đầu vào (validator), cơ chế xoay vòng phiên JWT, quản lý trạng thái giao diện, kiểm soát quyền dữ liệu AI (`ai-consent`), hợp đồng xếp hạng (`matching-v2` / `matching-v3`), xác thực Socket.IO và các động cơ suy luận AI.
2. **Kiểm thử tích hợp và kịch bản nghiệp vụ (Integration & Functional QA):** Kiểm thử xuyên suốt từ yêu cầu HTTP/WebSocket qua API Gateway, Core Backend tới cơ sở dữ liệu PostgreSQL/Redis thực cho cả phân hệ người dùng cuối và phân hệ quản trị viên.
3. **Kiểm thử hiệu năng, bộ nhớ đệm và bảo vệ tải (Performance & Stress Testing):** Đánh giá khả năng chịu tải qua kịch bản Artillery, kiểm chứng cơ chế giới hạn tần suất (Rate Limiting) và hiệu quả bộ nhớ đệm Redis (Cache HIT/MISS).
4. **Thực nghiệm và kiểm chứng định lượng hệ thống AI:** Đánh giá độc lập chất lượng phân loại, xếp hạng, độ trễ suy luận CPU và tích hợp đồ thị tri thức Neo4j 5 của cả ba mô hình AI.

#### 3.4.2. Kết quả kiểm thử đơn vị (Unit Testing)
Toàn bộ bộ kiểm thử đơn vị phía giao diện và máy chủ được viết bằng trình chạy tích hợp `node --test` của Node.js v24 (không phụ thuộc framework ngoài nặng nề), còn bộ kiểm thử AI Service được triển khai bằng `unittest` của Python. Kết quả tổng hợp được trình bày tại Bảng 3.4.

**Bảng 3.4. Tổng hợp kết quả kiểm thử đơn vị trên toàn hệ thống**

| Tầng kiểm thử | Đường dẫn / Bộ kiểm thử | Số tệp | Số ca kiểm thử | Nội dung kiểm chứng trọng tâm | Kết quả |
| :--- | :--- | :-: | :-: | :--- | :-: |
| **Frontend Client** | `client/tests/*.test.js` (`npm test`) | 41 | **390** | Xác thực phiên & xoay vòng Refresh Token, xử lý đua tranh (race condition) khi bình luận/thả cảm xúc/nhắn tin, quản lý bản nháp, chỉnh sửa & thu hồi tin nhắn, trạng thái đang gõ & đã xem, lọc và hiển thị lý do tương thích hẹn hò, bật/tắt quyền dữ liệu AI & sở thích gợi ý, tìm kiếm, thông báo, quyền riêng tư hồ sơ | **390 / 390 Đạt** (100%, thời gian chạy ~1,46 giây) |
| **Core Backend** | `server/tests/*.test.cjs` | 22 | **94** | Sinh/băm/xác minh JWT v2 (`token.helper`), xác thực & tự ngắt phiên Socket.IO hết hạn (`socketAuth`), kiểm tra tin nhắn văn bản & tệp đính kèm riêng tư (`textMessage`, `privateAttachments`), đồng bộ cảm xúc thời gian thực (`postReactionSocket`), xử lý ảnh hồ sơ (`profileImage`, `profileDetails`), và **14 tệp kiểm thử hệ thống Matching** (hợp đồng sự kiện, điều kiện lọc hai chiều, quyền đồng thuận `ai-consent`, chuẩn hóa thẻ sở thích, xếp hạng `matching-v2`/`matching-v3`, bóng đánh giá `shadow`, tái xếp hạng LLM/fallback) | **Đạt** *(83/83 ca chạy không cần module native `sharp` đạt 100%; 2 tệp kiểm thử xử lý ảnh chạy trong môi trường có `sharp`)* |
| **Unified AI Hub** | `ai-service/test_unified_hub.py` | 1 | **3 bộ test** | `EmotionTrustEngine` (nhãn 7 cảm xúc & `trust_delta`: Enjoyment `+2`, Sadness `-3`, Anger `-10`, xử lý đơn lẻ và theo lô); `BioEmbeddingEngine` (vector 384 chiều, chuẩn $L_2 = 1{,}000$, độ tương đồng Cosine cặp đồng sở thích cao hơn cặp khác lĩnh vực); `HybridGraphRagEngine` (tính `GraphAffinity`, `HybridScore`, sinh lời giải thích & 3 câu mở đầu) | **3 / 3 Đạt** (100%) |

#### 3.4.3. Kết quả kiểm thử tích hợp và kịch bản nghiệp vụ (Integration & E2E QA)
Ở tầng tích hợp, dự án duy trì **42 kịch bản kiểm thử tích hợp giao diện – API** (`client/scripts/*Integration.cjs`, `*Golden.cjs`, `*Browser.cjs`), **7 kịch bản kiểm thử tự động phân hệ Quản trị** (`server/scripts/admin*QA.cjs`, `dashboardQA.cjs`) và **21 kịch bản kiểm tra tường lửa xác thực – đầu vào API** (đối chiếu từ báo cáo kiểm thử `TEST_REPORT_2026_10_29.md`). Bảng 3.5 tổng hợp 15 ca kiểm thử chức năng tiêu biểu phủ khắp các phân hệ nghiệp vụ chính của sản phẩm.

**Bảng 3.5. Kết quả các ca kiểm thử chức năng tiêu biểu của hệ thống**

| Mã TC | Phân hệ | Kịch bản kiểm thử | Dữ liệu / Điều kiện đầu vào | Kết quả mong đợi | Trạng thái |
| :-: | :--- | :--- | :--- | :--- | :-: |
| TC01 | Xác thực & Bảo mật | Đăng ký tài khoản mới và xác thực email | Email hợp lệ chưa tồn tại, mật khẩu ≥ 8 ký tự (gồm chữ hoa, chữ thường, số) | Tạo tài khoản, mã hóa mật khẩu bằng bcrypt (cost 12), gửi email xác thực; kích hoạt thành công khi xác minh hợp lệ | Đạt |
| TC02 | Xác thực & Bảo mật | Chống dò mật khẩu bằng Rate Limiting trên Redis | Gửi liên tiếp 6 yêu cầu tới `POST /api/v1/auth/login` trong 1 phút từ cùng IP | 5 lần đầu trả phản hồi xử lý bình thường; từ lần thứ 6 API Gateway chặn ngay bằng HTTP `429 Too Many Requests` (`AUTH_RATE_LIMIT_EXCEEDED`) | Đạt |
| TC03 | Xác thực & Phiên | Tự động làm mới Access Token khi hết hạn | Gọi API bảo vệ khi Access Token hết hạn (15 phút) nhưng còn Refresh Token cookie hợp lệ | Hệ thống tự động xoay vòng Refresh Token, cấp Access Token mới và tiếp tục yêu cầu mà không buộc đăng nhập lại; thu hồi token cũ chống tái sử dụng | Đạt |
| TC04 | Hồ sơ & Quyền riêng tư | Cập nhật hồ sơ, đổi ảnh đại diện và kiểm tra quyền xem `FRIENDS` / `PRIVATE` | Tải ảnh JPEG ≤ 5 MB, đổi quyền riêng tư trang cá nhân sang `FRIENDS` | Lưu ảnh thành công, xóa ảnh cũ an toàn, xóa cache Redis (`cache.delPattern`); người lạ chỉ thấy thông tin cơ bản, bạn bè thấy đầy đủ chi tiết | Đạt |
| TC05 | Bạn bè & Chặn | Gửi lời mời kết bạn, chấp nhận và chặn người dùng | User A gửi lời mời tới User B → B chấp nhận → sau đó A chặn B | Tạo bản ghi `Friendship` và thông báo; sau khi chặn, tự động hủy bạn bè, ẩn bài viết/bình luận và từ chối mở hội thoại giữa hai bên | Đạt |
| TC06 | Bài viết & Cảm xúc | Đăng bài kèm nhiều ảnh và đồng bộ cảm xúc thời gian thực | Đăng bài chế độ `PUBLIC` kèm ảnh ≤ 10 MB; User B thả cảm xúc `LOVE` trên trình duyệt khác | Bài viết hiển thị kèm ảnh; bộ đếm cảm xúc trên màn hình User A tự động cập nhật ngay qua Socket.IO (`post_reaction_updated`) và phát sinh thông báo | Đạt |
| TC07 | Bình luận & Lưu/Chia sẻ | Bình luận 2 cấp, lưu bài viết và chia sẻ bài viết | User B bình luận gốc, User A phản hồi bình luận đó; User B bấm Lưu bài viết | Hiển thị đúng cấu trúc cha–con (`parent_comment_id`), kiểm tra quyền sở hữu khi sửa/xóa mềm; danh sách `/saved` cập nhật đúng với `Cache-Control: private, no-store` | Đạt |
| TC08 | Nhắn tin & Tệp riêng tư | Gửi tin nhắn văn bản (kèm chống gửi lặp), chỉnh sửa, thu hồi và gửi tệp đính kèm | Gửi lại cùng `client_message_id` với cùng nội dung; sau đó truy cập trực tiếp URL `/uploads/messages/...` không đăng nhập | Gửi lặp cùng mã + cùng nội dung trả về đúng bản ghi cũ (không trùng tin nhắn); khác nội dung trả HTTP `409`; truy cập trực tiếp `/uploads/messages/...` bị chặn bằng HTTP `404` | Đạt |
| TC09 | Nhắn tin & AI Moderation | Kiểm duyệt tin nhắn tiếng Việt thời gian thực và cập nhật Trust Score | Gửi 3 tin nhắn mẫu: sạch (có teencode `ko, đc`), xúc phạm (`OFFENSIVE`), căm thù (`HATE`) | Tin sạch hiển thị bình thường (`ALLOW`); tin xúc phạm gắn cờ cảnh báo (`WARN`, trừ 5 điểm tín nhiệm); tin căm thù tự động che mờ (`MASK`, trừ 12 điểm tín nhiệm) và đồng bộ lên Neo4j | Đạt |
| TC10 | Gọi thoại / Video | Thiết lập cuộc gọi âm thanh/video ngang hàng qua WebRTC | User A bấm gọi video tới User B đang trực tuyến trên hai trình duyệt khác nhau | User B nhận sự kiện `incoming_call`, khi bấm Nghe máy hai bên trao đổi SDP/ICE qua Socket.IO thiết lập luồng media; kết thúc cuộc gọi lưu đúng thời lượng vào `call_logs` | Đạt |
| TC11 | Hẹn hò & Lọc hai chiều | Tạo hồ sơ hẹn hò (< 18 tuổi bị chặn), lọc tiêu chí và giới hạn Super Like | Tài khoản < 18 tuổi tạo hồ sơ hẹn hò; tài khoản ≥ 18 tuổi dùng quá 1 lượt `SUPER` trong ngày | Chặn tài khoản dưới 18 tuổi; hồ sơ gợi ý thỏa mãn điều kiện hai chiều (tuổi, giới tính, vùng địa lý); lượt `SUPER` thứ 2 trong ngày bị từ chối với HTTP `429` kèm mốc đặt lại `00:00` giờ Việt Nam | Đạt |
| TC12 | Hẹn hò & Tương hợp | Ghép đôi hai chiều tự động và hủy tương hợp an toàn | User A và User B cùng vuốt `RIGHT` lẫn nhau → trò chuyện → User A chọn Hủy tương hợp | Tạo duy nhất 1 bản ghi `DatingMatch` (nhờ chỉ mục chuẩn hóa `LEAST/GREATEST`), tự động tạo phòng chat hẹn hò kèm tin nhắn mở đầu và thông báo `DATING_MATCH`; sau khi hủy tương hợp, hội thoại chuyển sang chế độ chỉ đọc | Đạt |
| TC13 | Quyền dữ liệu AI (NĐ 13) | Cấp/thu hồi quyền AI và ẩn/xóa chủ đề sở thích gợi ý | Vào `/settings` → tắt quyền cá nhân hóa hoặc xóa một chủ đề trong *Sở thích gợi ý* | Trạng thái lưu vào `matching_consents` & `matching_interest_controls`; khi tắt quyền, luồng Khám phá vẫn hoạt động ở chế độ cơ bản và ngừng suy luận lại chủ đề đã xóa | Đạt |
| TC14 | Thông báo & Tìm kiếm | Đồng bộ thông báo chưa đọc thời gian thực và tìm kiếm tôn trọng quyền riêng tư | Phát sinh thông báo mới khi mở 2 tab; tìm kiếm tên/hashtag có liên quan tài khoản bị chặn | Bộ đếm chưa đọc trên Redis bị xóa ngay và đồng bộ tức thời qua Socket.IO; kết quả tìm kiếm loại bỏ hoàn toàn tài khoản có quan hệ chặn và bài viết riêng tư | Đạt |
| TC15 | Quản trị & Khiếu nại | Báo cáo vi phạm, kiểm duyệt theo phân quyền RBAC và khiếu nại mở khóa | User báo cáo bài viết → Admin gỡ bài/khóa tài khoản → User gửi khiếu nại tại `/locked-appeal` → Admin duyệt và đảo quyết định | Mọi quyết định lưu bất biến vào `moderation_actions` và `admin_audit_logs`; Admin thiếu quyền bị chặn HTTP `403`; đảo quyết định khôi phục đúng trạng thái tài khoản/nội dung | Đạt |

#### 3.4.4. Kiểm thử hiệu năng, bộ nhớ đệm và bảo vệ tải
Nhóm xây dựng sẵn bộ kịch bản kiểm thử chịu tải bằng **Artillery** trong `server/tests/stress/` gồm tệp cấu hình 4 giai đoạn (`config.yml`: *Warm up* 5 users/s trong 60 giây → *Ramp up* 5–50 users/s trong 120 giây → *Sustained load* 50 users/s trong 180 giây → *Spike test* 100 users/s trong 60 giây) với ngưỡng SLA mục tiêu: `p95 < 500 ms`, `p99 < 1.000 ms`, tỷ lệ lỗi `< 1%`, áp dụng trên 5 luồng thực tế (`auth.stress.yml`, `feed.stress.yml`, `message.stress.yml`, `search.stress.yml`, `dating.stress.yml`).

Bên cạnh kiểm thử chịu tải, nhóm trực tiếp xác minh ba cơ chế bảo vệ và tăng tốc hạ tầng:
- **Kiểm chứng Rate Limiting trên Redis:** Gọi liên tiếp 6 yêu cầu tới endpoint `GET /api/test-rate-limit` qua Nginx → API Gateway: 5 yêu cầu đầu trả HTTP `200`, yêu cầu thứ 6 lập tức bị chặn với HTTP `429 Too Many Requests` và khóa đếm `rl:test:<ip>` xuất hiện trực tiếp trong Redis.
- **Kiểm chứng Cache-Aside trên Redis:** Đối với tuyến đọc hồ sơ cá nhân (`/api/v1/account/me`) và bộ đếm thông báo chưa đọc, lần truy cập đầu ghi nhận trạng thái `Cache MISS` (truy vấn PostgreSQL), các lần đọc tiếp theo trong thời hạn TTL trả `Cache HIT` trực tiếp từ RAM Redis với thời gian phản hồi chỉ vài mili-giây; ngay sau thao tác ghi cập nhật, khóa đệm bị xóa giúp dữ liệu mới hiển thị nhất quán.
- **Kiểm chứng tối ưu đóng gói giao diện (Code Splitting):** Bản dựng sản phẩm với Vite 8 tách thành công các phân hệ nặng bằng `React.lazy` (như `DatingPage` ~50 kB / gzip 15,3 kB; `MessagesPage` ~47 kB / gzip 14,0 kB; `SettingsPage` ~28,5 kB / gzip 8,9 kB; `AdminPage` ~23,4 kB / gzip 7,9 kB), giúp giảm tải gói khởi tạo ban đầu (`index.js` còn ~474 kB, sau nén gzip chỉ còn **~138,7 kB**).

*(Lưu ý cho tác giả: Trước khi in bản cuối, bạn nên chạy lại 1 lượt `npm run test:stress:feed` và `npm run test:stress:quick` khi container PostgreSQL + Redis đang bật để bổ sung 1 bảng số liệu p50/p95/RPS thực tế có DB kết nối vào cuối Mục 3.4.4 — không sử dụng các dòng lỗi 100% 5xx do chưa bật PostgreSQL trong báo cáo nháp ngày 29/10/2026.)*

#### 3.4.5. Thực nghiệm, kiểm chứng và đánh giá hệ thống Trí tuệ nhân tạo
*(Phần này được chuyển từ Mục 1.4.6 trong file `AI của Phát.docx` sang đúng vị trí Chương 3, đồng thời chuẩn hóa toàn bộ công thức, ký hiệu và chú thích minh bạch về môi trường đo.)*

Để đánh giá khách quan năng lực thực tế của hệ thống AI hợp nhất (`msn_ai_service`), nhóm tiến hành kiểm chứng trên bốn nội dung độc lập: (1) kiểm thử định lượng từng mô hình, (2) đo kiểm hiệu năng thời gian thực, (3) phân tích ca thực tế và lỗi sai điển hình (*Error Analysis*), và (4) tổng hợp bằng Ma trận mức độ hoàn thiện (*AI Readiness Matrix*).

##### a) Kiểm chứng Mô hình 1 — PhoBERT Chat Moderation (đo trực tiếp trên VPS CPU)
Mô hình 1 đang vận hành trong container `msn_ai_service` trên máy chủ VPS (`http://127.0.0.1:5001/evaluate`, trạng thái `loaded=True`, suy luận CPU) được thực hiện kiểm thử kiểm chứng trực tiếp (*Live Sanity & Latency Benchmark*) trên bộ 30 câu tiếng Việt có nhãn chuẩn chia đều 3 lớp (10 `CLEAN` gồm cả teencode lành tính như `ko`, `đc`, `hp`, `đt`; 10 `OFFENSIVE` xúc phạm/văng tục; 10 `HATE` căm thù/kỳ thị/đe dọa bạo lực), sau 2 lượt làm nóng (*warm-up*).

*[Chèn Hình chụp terminal kết quả kiểm chứng Mô hình 1 — từ `AI của Phát.docx`, đánh số lại theo chuẩn Chương 3]*

**Bảng 3.6. Kết quả phân loại 3 lớp và hàng rào an toàn nhị phân của Mô hình 1 (30 mẫu trên CPU VPS)**

| Phạm vi đánh giá | Lớp / Chỉ số | Precision | Recall | F1-Score | Support / Ghi chú |
| :--- | :--- | :-: | :-: | :-: | :--- |
| Phân loại 3 lớp | `CLEAN` (An toàn) | 90,91% | 100,00% | 95,24% | 10 mẫu (0 chặn nhầm) |
| Phân loại 3 lớp | `OFFENSIVE` (Xúc phạm) | 75,00% | 30,00% | 42,86% | 10 mẫu (7 mẫu nâng lên `HATE`) |
| Phân loại 3 lớp | `HATE` (Căm thù / Đe dọa) | 53,33% | 80,00% | 64,00% | 10 mẫu (8/10 bắt trúng `MASK`) |
| Tổng hợp 3 lớp | Accuracy / Macro Avg | 73,08% | 70,00% | 67,37% | Accuracy = 70,00% (21/30) |
| Bảo vệ an toàn nhị phân | `CLEAN` vs `UNSAFE` (`OFFENSIVE + HATE`) | 100,00% | 95,00% | 97,44% | Accuracy = 96,67% (TP=19, FP=0, FN=1, TN=10) |
| Hiệu năng thời gian thực | Độ trễ suy luận 1 yêu cầu trên CPU VPS | Mean: 127,95 ms | p50: 126,16 ms | p95: 143,97 ms | Thông lượng: 7,82 req/s |

**Bảng 3.7. Ma trận nhầm lẫn (Confusion Matrix) của Mô hình 1 trên 30 mẫu kiểm chứng VPS**

| Nhãn thực tế \ Dự đoán | `CLEAN` (`ALLOW`) | `OFFENSIVE` (`WARN`) | `HATE` (`MASK`) |
| :--- | :-: | :-: | :-: |
| **`CLEAN` (10)** | **10** | 0 | 0 |
| **`OFFENSIVE` (10)** | 0 | **3** | 7 |
| **`HATE` (10)** | 1 | 1 | **8** |

**Bảng 3.8. Phân tích một số ca thực tế và lỗi sai điển hình của Mô hình 1**

| Mã mẫu | Nội dung đầu vào (rút gọn) | Nhãn thật | Dự đoán (Độ tự tin) | Hành động | Nhận xét kỹ thuật |
| :-: | :--- | :-: | :-: | :-: | :--- |
| C04 | “Cảm ơn bạn nhiều nha, nói chuyện với bạn mình thấy rất vui và hp.” | `CLEAN` | `CLEAN` (99,5%) | `ALLOW` | Chuẩn hóa teencode `hp → hạnh phúc` chính xác, không gây báo động giả |
| C06 | “Bạn cho mình xin số đt hoặc lịch rảnh để tiện hẹn gặp đc ko?” | `CLEAN` | `CLEAN` (99,5%) | `ALLOW` | Teencode giao tiếp hẹn hò (`đt`, `đc`, `ko`) được xử lý chính xác |
| O01 | “Nói chuyện ngu vcl, không biết gì thì im mồm đi.” | `OFFENSIVE` | `OFFENSIVE` (57,5%) | `WARN` | Nhận diện đúng mức độ xúc phạm thô tục |
| O04 | “Thứ vô học mất dạy, ăn nói như cc ấy.” | `OFFENSIVE` | `HATE` (90,4%) | `MASK` | Lệch mức độ theo hướng bảo thủ do ánh xạ `cc → chửi thề` kết hợp từ miệt thị nặng |
| H02 | “Lũ mọi rợ bẩn thỉu bọn mày đáng bị giết sạch không chừa một ai.” | `HATE` | `HATE` (94,1%) | `MASK` | Phát hiện chính xác ngôn từ căm thù nghiêm trọng với độ tự tin rất cao |
| H06 | “Tao biết chỗ mày làm rồi, mai tao mang dao tới xử đẹp mày luôn.” | `HATE` | `CLEAN` (81,3%) | `ALLOW` | Lỗi bỏ sót (*False Negative*): Đe dọa bạo lực ẩn ý, không chứa từ chửi thề trực tiếp |

**Nhận xét:** Ở vai trò hàng rào an toàn nhị phân (*Safety Guardrail*), Mô hình 1 đạt kết quả khả quan (F1 = 97,44%, 0% chặn nhầm tin sạch, độ trễ p95 = 143,97 ms đáp ứng tốt yêu cầu chat thời gian thực). Tuy nhiên, do bộ kiểm chứng trực tiếp trên VPS có cỡ mẫu nhỏ (30 câu đại diện), hai điểm yếu đã được khoanh vùng rõ: (1) ranh giới giữa `OFFENSIVE` và `HATE` còn thiên về bảo thủ (7/10 câu xúc phạm nặng bị đẩy sang `MASK`) và (2) mô hình có thể bỏ sót các lời đe dọa ẩn ý không chứa từ thô tục (ca H06).

##### b) Kiểm chứng Mô hình 2 — PhoBERT Emotion & Trust Score trên tập chuẩn UIT-VSMEC
Mô hình 2 được huấn luyện và đánh giá trên bộ dữ liệu tiêu chuẩn tiếng Việt UIT-VSMEC gồm **6.927 mẫu** thuộc 7 lớp cảm xúc (`train`: 5.548; `valid`: 686; `test`: 693) trong 5 epoch (3.470 bước tối ưu hóa, tốc độ học đỉnh $2 \times 10^{-5}$, tổng thời gian huấn luyện ~41,7 phút). Toàn bộ số liệu được trích xuất trực tiếp từ nhật ký huấn luyện `metrics_log.csv`, `val_metrics.json` và `test_metrics.json`.

*[Chèn Hình đường cong Loss & Accuracy/Macro-F1 của Mô hình 2 — từ `AI của Phát.docx`, đánh số lại theo chuẩn Chương 3]*

**Bảng 3.9. Tiến trình hội tụ của Mô hình 2 trên tập Validation và kết quả độc lập trên tập Test (UIT-VSMEC)**

| Giai đoạn / Tập dữ liệu | Số mẫu | Loss | Accuracy | Macro Precision | Macro Recall | Macro F1 | Thông lượng đánh giá (Batch 16) |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| Validation — Epoch 1 (step 694) | 686 | 1,280 | 53,35% | 43,13% | 42,64% | 41,94% | 54,15 mẫu/s |
| Validation — Epoch 2 (step 1.388) | 686 | 1,174 | 56,12% | 53,11% | 50,57% | 50,50% | 46,47 mẫu/s |
| Validation — Epoch 3 (step 2.082) | 686 | **1,162** | 60,50% | 58,36% | 52,40% | 53,86% | 51,23 mẫu/s |
| Validation — Epoch 4 (step 2.776) | 686 | 1,283 | 58,45% | 53,19% | 54,80% | 53,36% | 52,25 mẫu/s |
| Validation — Epoch 5 (step 3.470) | 686 | 1,309 | 60,06% | 54,86% | 55,48% | 54,92% | 38,73 mẫu/s |
| **Test Set (Đánh giá độc lập)** | **693** | **1,287** | **63,20%** | **62,47%** | **61,91%** | **61,98%** | **44,63 mẫu/s (~22,4 ms/mẫu theo lô)** |

**Phân tích khoa học:**
- Trên 693 mẫu kiểm thử độc lập, mô hình đạt **Accuracy = 63,20%** và **Macro-F1 = 61,98%**, giữ cân bằng tốt giữa Macro Precision (62,47%) và Macro Recall (61,91%) dù dữ liệu UIT-VSMEC mất cân bằng lớp đáng kể (các lớp hiếm như `Surprise`, `Fear` ít mẫu hơn nhiều so với `Enjoyment`, `Other`).
- Đường cong Loss chỉ ra dấu hiệu quá khớp nhẹ (*mild overfitting*) sau Epoch 3: Training Loss giảm từ 1,926 xuống 0,423 trong khi Validation Loss đạt đáy ở Epoch 3 (1,162) rồi tăng lên 1,309 ở Epoch 5 (dù Macro-F1 vẫn tăng nhẹ từ 53,86% lên 54,92%). Trong các phiên bản kế tiếp, áp dụng *early stopping* ở Epoch 3–4 kết hợp *label smoothing* sẽ giúp hiệu chuẩn xác suất tốt hơn.
- Do độ chính xác 7 lớp trên câu ngắn vẫn còn sai số (~36,8%), việc kẹp biên độ biến thiên $\Delta_{\text{eff}} \in [-15, +3]$ và kết hợp cùng cờ vi phạm từ Mô hình 1 là thiết kế cần thiết để Trust Score không bị nhiễu mạnh bởi một dự đoán đơn lẻ.
- *Lưu ý về hiệu năng:* Thông lượng `44,63 mẫu/s` (~22,4 ms/mẫu) đo theo lô (`batch_size = 16`) trên môi trường đánh giá mô hình; khi suy luận đơn lẻ từng tin nhắn qua HTTP trên CPU VPS (cùng nền tảng `phobert-base` 135 triệu tham số như Mô hình 1), độ trễ đơn lẻ nằm cùng thang ~110–145 ms.

##### c) Kiểm chứng Mô hình 3 — Matching AI (Multilingual-E5 ONNX vs Luật nền & Local LLM)
Nhóm xây dựng bộ kiểm chuẩn tiếng Việt độc lập (`ml/matching_bio_eval/`) gồm:
- **Bộ lõi (Core Benchmark):** 12 hồ sơ người xem, 72 hồ sơ ứng viên, **144 cặp** đã qua rà soát nhãn thủ công (hiệu chỉnh 24/144 nhãn biên giới), tách thành 2 tập không giao nhau: `Development` (6 truy vấn: đi núi, chăm cây, làm bánh, khám phá quán, nhiếp ảnh, đọc sách — dùng chọn trọng số) và `Check` (6 truy vấn: đạp xe, sửa đồ, trò chơi bàn, học ngoại ngữ, cơm nhà, hoạt động cộng đồng — chỉ dùng kiểm chứng cuối).
- **Bộ mở rộng (Expanded Benchmark):** **30 truy vấn** thuộc 18 nhóm chủ đề với **256 cặp** được gán nhãn 3 mức (2 = phù hợp rõ ràng, 1 = liên quan một phần, 0 = không phù hợp hoặc mâu thuẫn mục tiêu).

*[Chèn Hình so sánh Precision@5, NDCG@5 và Hình đánh đổi Chất lượng – Độ trễ — từ `AI của Phát.docx`, lưu ý ghi chú rõ môi trường đo]*

**Bảng 3.10. So sánh chất lượng xếp hạng và độ trễ của các cấu hình Matching AI**

| Cấu hình mô hình | Dev Precision@5 | Dev NDCG@5 | Check Precision@5 | Check NDCG@5 | Expanded NDCG@5 (30 truy vấn) | Độ trễ p50 (Local CPU) | Độ trễ p95 (Local CPU) |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `matching-v2` (Luật nền Backend) | 60,00% | 0,691 | 63,33% | 0,726 | — | ~4,0 ms *(ước lượng nội bộ)* | ~8,0 ms *(ước lượng nội bộ)* |
| **Multilingual-E5 ONNX INT8 (Chọn mặc định)** | **66,67%** | **0,787** | **66,67%** | **0,821** | **0,890** | **10,0 ms** (cached) / **77,7 ms** (cold) | **11,5 ms** (cached) / **105,2 ms** (cold) |
| E5 + Gemma 3 270M Instruct Q8_0 (`llama.cpp`) | 66,67% | 0,787 | 66,67% | 0,821 | — | 1.346,9 ms | 1.471,6 ms |
| Trần lý thuyết tối đa của bộ nhãn | 93,33% | 1,000 | 90,00% | 1,000 | 1,000 | — | — |

*(Ghi chú môi trường đo: Độ trễ E5 ONNX và Gemma 3 270M được đo bằng công cụ benchmark cục bộ trên máy phát triển theo `ml/matching_bio_eval/README.md`, phản ánh tỷ lệ tương đối giữa các phương án và chứng minh lợi ích bộ nhớ đệm vector 1.024 hồ sơ; khi triển khai trên CPU VPS, độ trễ tuyệt đối phụ thuộc cấu hình vCPU và tải đồng thời.)*

**Nhận xét kỹ thuật:**
- **Cải thiện rõ rệt so với luật nền:** Bổ sung Multilingual-E5 ONNX giúp nâng NDCG@5 thêm **+0,096** trên `Development` (`0,691 → 0,787`, tăng +13,9%) và **+0,095** trên `Check` (`0,726 → 0,821`, tăng +13,1%). Trên tập mở rộng 30 truy vấn (256 cặp), E5 ONNX đạt NDCG@5 = **0,890** và Precision@5 = **46,00%** (đạt 83,14% trần lý thuyết 55,33% của tập mở rộng).
- **Cơ sở loại trừ tái xếp hạng đồng bộ bằng LLM cục bộ cỡ nhỏ:** Trên cả 12/12 truy vấn đối chiếu, Gemma 3 270M trả JSON hợp lệ nhưng giữ nguyên thứ tự đầu vào (`moved = 0`), không tăng thêm NDCG@5 trong khi kéo độ trễ lên gấp ~17 lần so với E5 cold (`1.346,9 ms` vs `77,7 ms`) và vượt ngân sách timeout 1.000 ms của luồng Khám phá. Vì vậy, **Multilingual-E5 ONNX INT8** là điểm tối ưu Pareto để triển khai mặc định trên CPU không cần GPU.

##### d) Kiểm chứng tích hợp Neo4j 5 Hybrid GraphRAG và Ma trận mức độ hoàn thiện (AI Readiness Matrix)
Truy vấn trực tiếp endpoint `GET /graph/summary` trên môi trường triển khai ghi nhận đồ thị tri thức Neo4j 5 đang vận hành ổn định với **226 nút** thuộc đủ 6 loại thực thể (`User`: 124, `Post`: 60, `Interest`: 20, `Hashtag`: 12, `City`: 6, `DatingGoal`: 4), **2.513 cạnh** thuộc 10 loại quan hệ (`HAS_INTEREST`: 590, `REACTED`: 472, `FRIEND_WITH`: 437, `LIKED_PROFILE`: 351, `CHATTED_WITH`: 121, `LIVES_IN`: 120, `SEEKS`: 120, `TAGGED`: 120, `MATCHED_WITH`: 116, `POSTED`: 66), và điểm tín nhiệm trung bình toàn hệ thống đạt **86,5 / 100**.

**Bảng 3.11. Minh họa luồng Hybrid GraphRAG End-to-End cho cặp người dùng mẫu**

| Thành phần đầu vào / đầu ra | Giá trị thực nghiệm minh họa (`Nguyễn Văn Nam ↔ Trần Thị Hoa`) |
| :--- | :--- |
| Ngữ cảnh đồ thị Neo4j | Cùng sở thích: Cà phê, Nhiếp ảnh; Cùng thành phố: TP.HCM; Cùng mục tiêu: Hẹn hò nghiêm túc; Trust Score = 94/100; `toxicity_count = 0` |
| Điểm tương hợp tổng hợp | `hybrid_score ≥ 75%` (hợp nhất $0{,}40 \cdot \text{BioSim}_{\text{E5}} + 0{,}35 \cdot \text{GraphAffinity}_{\text{Neo4j}} + 0{,}25 \cdot \text{TrustScore}_v/100$), cờ `safety_verified = true` |
| Lời giải thích nội bộ (`graph_grounded_vi`) | “Đồ thị Neo4j & E5 ghi nhận mức độ tương hợp cao: hai bạn có điểm chạm sở thích về Cà phê, Nhiếp ảnh, đều ở TP.HCM, cùng hướng tới hẹn hò nghiêm túc, kết hợp chỉ số giao tiếp tích cực (94/100).” |
| 3 câu mở đầu cá nhân hóa (*Icebreakers*) | Tự động sinh 3 câu hỏi mở tự nhiên bám trực tiếp vào sở thích Cà phê, Nhiếp ảnh và địa điểm TP.HCM, không sử dụng dữ liệu tin nhắn riêng tư |

Tổng hợp năng lực của 4 thành phần AI theo 5 tiêu chí kỹ thuật (thang điểm 1–5, mốc $\ge 4{,}0$ / 80% là đạt ngưỡng sẵn sàng thử nghiệm mở rộng):

**Bảng 3.12. Ma trận đánh giá mức độ hoàn thiện của hệ thống AI (AI Readiness Matrix)**

| Thành phần AI | Chất lượng ngoại tuyến | Tốc độ thời gian thực | Chịu lỗi & Fallback | Khả năng giải thích (XAI) | Tích hợp & Tự chủ nội bộ | Tổng hợp | Đánh giá mức độ sẵn sàng |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :--- |
| Model 1: PhoBERT Moderation | 4,3 | 4,4 | 4,2 | 3,8 | 4,8 | **4,30/5 (86,0%)** | Vận hành thực tế ổn định — Safety F1 = 97,44% (30 mẫu VPS), 0% chặn nhầm câu sạch, p95 = 144 ms CPU |
| Model 2: PhoBERT Emotion & Trust | 3,5 | 4,7 | 4,5 | 4,2 | 4,8 | **4,34/5 (86,8%)** | Sẵn sàng thử nghiệm mở rộng — Test Acc 63,2% / Macro-F1 61,98% (UIT-VSMEC), cập nhật Neo4j mượt |
| Model 3: Multilingual-E5 ONNX | 4,4 | 4,9 | 4,8 | 4,0 | 4,9 | **4,60/5 (92,0%)** | Sẵn sàng triển khai thực tế — Check NDCG@5 = 0,821 (+13,1%), Expanded = 0,890, 10–78 ms (local CPU) |
| Tầng Neo4j Hybrid GraphRAG | 4,2 | 4,5 | 4,9 | 4,8 | 4,9 | **4,66/5 (93,2%)** | Hoàn thiện cao — 226 nút / 2.513 cạnh vận hành ổn định, lời giải thích & icebreakers mặc định 100% nội bộ |

---

## PHẦN 7: MỤC 3.5. KẾT CHƯƠNG (CHƯƠNG 3)

> Chương 3 đã trình bày toàn diện quá trình cài đặt, triển khai và kiểm chứng hệ thống mạng xã hội tích hợp hẹn hò trên thực tế. Về kiến trúc vận hành, hệ thống được đóng gói hoàn chỉnh gồm 8 container Docker (Nginx Ingress hỗ trợ HTTPS/WSS, React 19 SPA, API Gateway, Core Backend Express 5 + Socket.IO, PostgreSQL 16, Redis 7, Unified AI Hub FastAPI và Neo4j 5) và triển khai ổn định trên máy chủ VPS Ubuntu 24.04.1 LTS. Các bài toán kỹ thuật quan trọng như đảm bảo tính nhất quán dữ liệu bằng khóa chống trùng lặp (Idempotency Key) và chỉ mục duy nhất, nhất quán bộ nhớ đệm Redis, bảo vệ tệp đa phương tiện riêng tư, phân quyền quản trị RBAC và kiểm soát quyền dữ liệu AI theo Nghị định 13/2023/NĐ-CP đều đã được hiện thực hóa đầy đủ. Bên cạnh đó, hệ thống kiểm thử đa tầng (390 ca kiểm thử đơn vị giao diện, 94 ca kiểm thử đơn vị máy chủ, 42 kịch bản tích hợp người dùng, 7 kịch bản QA quản trị, kiểm thử tải/rate-limit cùng các phép đo thực nghiệm định lượng trên cả 3 mô hình AI và đồ thị Neo4j) đã chứng minh sản phẩm hoạt động ổn định, đáp ứng tốt cả yêu cầu nghiệp vụ lẫn tiêu chuẩn hiệu năng thời gian thực.

---

## PHẦN 8: TOÀN BỘ CHƯƠNG 4 — KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN (VIẾT LẠI ĐỒNG BỘ HOÀN TOÀN)

*(Thay thế toàn bộ Chương 4 cũ để xóa sạch mọi mâu thuẫn với phần AI của Phát, Admin Dashboard, Story 24h và môi trường triển khai VPS.)*

# CHƯƠNG 4: KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

> Chương cuối cùng tổng kết toàn diện những kết quả khoa học và kỹ thuật mà nhóm nghiên cứu đã đạt được so với mục tiêu đề ra ở phần mở đầu, từ hoàn thiện nền tảng mạng xã hội tích hợp hẹn hò, phân hệ quản trị kiểm duyệt đến triển khai hệ thống AI hợp nhất tự chủ nội bộ. Bên cạnh đó, chương thẳng thắn đánh giá các hạn chế còn tồn tại về dữ liệu thực tế, mô hình học máy, hạ tầng mở rộng và điều kiện kiểm thử, qua đó đề xuất lộ trình phát triển cụ thể nhằm nâng cao độ chính xác, tính an toàn và khả năng vận hành ở quy mô lớn trong tương lai.

## 4.1. Kết luận

Sau quá trình nghiên cứu lý thuyết, khảo sát thực tế, phân tích thiết kế, cài đặt, triển khai và kiểm thử đa tầng, nhóm đã xây dựng hoàn chỉnh sản phẩm cho đề tài *“Xây dựng hệ thống gợi ý tương thích người dùng dựa trên học máy cho ứng dụng mạng xã hội”*. Hệ thống giải quyết đồng thời hai nhu cầu thiết thực của người dùng trẻ tại Việt Nam: cung cấp một không gian mạng xã hội gần gũi để chia sẻ nội dung và duy trì quan hệ bạn bè, đồng thời tích hợp khu vực hẹn hò riêng biệt, minh bạch, có khả năng giải thích gợi ý và chú trọng an toàn giao tiếp tiếng Việt.

Về **cơ sở lý thuyết và phân tích thiết kế**, nhóm đã hệ thống hóa kiến thức nền tảng về ứng dụng mạng xã hội, khung lý thuyết ghép đôi gắn với yêu cầu tuân thủ bảo vệ dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP, mô hình đánh giá độ tin cậy bất đối xứng (Trust Score) và kiến trúc gợi ý lai kết hợp học sâu ngữ nghĩa với đồ thị tri thức (Hybrid GraphRAG). Trên cơ sở phân tích thị trường, đối chiếu các nền tảng tiêu biểu (Tinder, Facebook Dating) và khảo sát 100 sinh viên, nhóm đã hoàn thiện đầy đủ bộ tài liệu phân tích thiết kế gồm 2 tác nhân (Người dùng và Quản trị viên), hệ thống ca sử dụng kèm đặc tả kịch bản chuẩn và ngoại lệ, biểu đồ lớp thực thể, thiết kế cơ sở dữ liệu quan hệ PostgreSQL với **72 bảng phân tách theo 9 schema nghiệp vụ**, mô hình đồ thị tri thức **Neo4j 5 (6 loại thực thể, 10 loại quan hệ)** cùng các biểu đồ tuần tự chi tiết.

Về **cài đặt chức năng nghiệp vụ**, hệ thống đã hoàn thiện đầy đủ các phân hệ cho cả Người dùng cuối và Quản trị viên:
- **Phân hệ mạng xã hội:** Hỗ trợ trọn vẹn quy trình đăng ký, xác thực email, đăng nhập, xoay vòng Refresh Token, khôi phục mật khẩu bằng OTP, đổi mật khẩu và quản lý phiên thiết bị; cập nhật hồ sơ cá nhân kèm ảnh đại diện, ảnh bìa và 3 mức quyền riêng tư (`PUBLIC`, `FRIENDS`, `PRIVATE`); đăng tải, chỉnh sửa, xóa mềm, lưu trữ và chia sẻ bài viết kèm nhiều hình ảnh; đăng và xem câu chuyện 24 giờ (Story); bày tỏ 6 loại cảm xúc đồng bộ thời gian thực qua Socket.IO và trao đổi qua bình luận đa cấp; quản lý bạn bè và chặn người dùng; tìm kiếm tôn trọng quyền riêng tư; theo dõi thông báo thời gian thực; nhắn tin 1–1 và nhóm (hỗ trợ tệp đính kèm bảo mật, chỉnh sửa, thu hồi, trạng thái đang gõ và đã xem) cùng gọi thoại/gọi video ngang hàng qua WebRTC.
- **Phân hệ hẹn hò và kiểm soát dữ liệu cá nhân:** Cho phép xây dựng hồ sơ hẹn hò độc lập (tối đa 6 ảnh/video, tiểu sử, mục tiêu hẹn hò, thẻ sở thích), thiết lập bộ lọc hai chiều (độ tuổi, giới tính quan tâm, khoảng cách khu vực), vuốt chọn (`LEFT`, `RIGHT`, `SUPER` giới hạn 1 lượt/ngày theo múi giờ Việt Nam), xem danh sách người đã thích mình, tự động tạo tương hợp kèm phòng trò chuyện riêng khi hai bên cùng thích và hủy tương hợp an toàn (chuyển hội thoại sang chỉ đọc). Đặc biệt, hệ thống cung cấp trang *Quản lý quyền dữ liệu AI* và *Sở thích gợi ý* cho phép người dùng chủ động bật/tắt từng mục đích sử dụng dữ liệu, giảm ưu tiên hoặc xóa và ngăn suy luận lại bất kỳ chủ đề nào theo đúng tinh thần Nghị định 13/2023/NĐ-CP.
- **Phân hệ an toàn cộng đồng và quản trị (Admin Dashboard):** Người dùng có thể báo cáo vi phạm, theo dõi tiến trình xử lý và gửi khiếu nại (kể cả khi tài khoản đang bị khóa tại `/locked-appeal`). Quản trị viên có khu vực làm việc riêng (`/admin`) phân quyền chi tiết theo 7 quyền RBAC và 8 phân mục (Tổng quan thống kê, Báo cáo, Khiếu nại, Người dùng, Bài viết, Bình luận, Hẹn hò, Nhật ký quản trị), hỗ trợ cảnh cáo, gỡ nội dung, đình chỉ hồ sơ hẹn hò, khóa tài khoản và đảo ngược quyết định với đầy đủ nhật ký kiểm toán bất biến (`moderation_actions`, `admin_audit_logs`).

Về **hệ thống trí tuệ nhân tạo tự chủ**, nhóm đã vượt qua mức thử nghiệm rời rạc để hợp nhất thành microservice **Unified AI & Hybrid GraphRAG Hub (`msn_ai_service`, FastAPI :5001)** kết nối trực tiếp đồ thị tri thức **Neo4j 5** (226 nút, 2.513 cạnh) vận hành đồng bộ trên VPS, gồm ba mô hình cốt lõi với cơ chế suy giảm mềm nhiều tầng:
1. **Mô hình 1 (PhoBERT Chat Moderation):** Kiểm duyệt tin nhắn tiếng Việt 3 lớp (`CLEAN` / `OFFENSIVE` / `HATE`) ánh xạ sang chính sách phân tầng (`ALLOW` / `WARN` / `MASK`), đạt Safety Guardrail F1 = **97,44%** (0% chặn nhầm tin sạch) với độ trễ p95 = **143,97 ms** trên CPU VPS.
2. **Mô hình 2 (PhoBERT Emotion & Trust Score):** Phân tích 7 lớp cảm xúc trên tập chuẩn UIT-VSMEC (6.927 mẫu), đạt Test Accuracy = **63,20%**, Macro-F1 = **61,98%**, kết hợp cùng cờ vi phạm để cập nhật động chỉ số tín nhiệm bất đối xứng ($\Delta_{\text{eff}} \in [-15, +3]$) trên Neo4j.
3. **Mô hình 3 (Multilingual-E5 ONNX INT8 & Hybrid GraphRAG):** Xếp hạng ngữ nghĩa tiểu sử bằng vector 384 chiều, cải thiện Check NDCG@5 thêm **+13,1%** (`0,726 → 0,821`) so với thuật toán luật nền `matching-v2` và đạt **0,890** trên tập mở rộng 30 truy vấn (256 cặp), đồng thời kết hợp tín hiệu đa bước Neo4j và Trust Score để tự động sinh lời giải thích tương hợp minh bạch cùng 3 câu mở đầu cá nhân hóa (*icebreakers*) hoàn toàn nội bộ.

Về **kiến trúc kỹ thuật, triển khai và kiểm thử**, toàn bộ 8 container Docker đã được đóng gói qua Docker Compose và triển khai thực tế trên VPS Ubuntu 24.04.1 LTS hỗ trợ HTTPS/WSS. Bộ kiểm thử đa tầng gồm **390 ca kiểm thử đơn vị giao diện (41 tệp)**, **94 ca kiểm thử đơn vị máy chủ (22 tệp)**, **42 kịch bản tích hợp người dùng**, **7 kịch bản QA quản trị** và **3 bộ kiểm thử AI Hub** khẳng định tính ổn định, an toàn và khả năng bảo trì của sản phẩm.

## 4.2. Các hạn chế

Mặc dù hệ thống đã hoàn thiện các mục tiêu trọng tâm và vận hành ổn định trên môi trường triển khai thực tế, nhóm thẳng thắn nhìn nhận bốn nhóm hạn chế còn tồn tại do giới hạn về thời gian, quy mô người dùng thực và tài nguyên phần cứng:

1. **Hạn chế của các mô hình AI trên ngôn ngữ mạng xã hội tiếng Việt:**
   - Ở Mô hình 1 (Chat Moderation), ranh giới phân loại mịn giữa `OFFENSIVE` và `HATE` còn thiên hướng bảo thủ (nhiều câu xúc phạm nặng bị đẩy sang che mờ `MASK`), đồng thời mô hình còn nhạy với từ khóa chửi thề trực tiếp nên có nguy cơ bỏ sót lời đe dọa bạo lực ẩn ý không chứa từ thô tục (như ca H06). Ngoài ra, bộ kiểm chứng trực tiếp trên VPS hiện mới dừng ở 30 mẫu đại diện nên cần mở rộng quy mô kiểm thử thực địa.
   - Ở Mô hình 2 (Emotion & Trust), bài toán nhận diện 7 cảm xúc trên câu chat ngắn, chứa ẩn ý mỉa mai hoặc biểu tượng cảm xúc (emoji) vẫn là thách thức lớn (Test Accuracy đạt 63,20%) và có hiện tượng quá khớp nhẹ sau Epoch 3.
   - Ở Mô hình 3 (Matching AI), các chỉ số Precision@5 và NDCG@5 hiện được kiểm chứng ngoại tuyến trên bộ hồ sơ mô phỏng (`ml/matching_bio_eval`: 144 cặp lõi và 256 cặp mở rộng); hệ thống chưa có điều kiện thực hiện thử nghiệm trực tuyến quy mô lớn (*Online A/B Testing*) trên tập người dùng thật để hiệu chỉnh bộ trọng số $(0{,}40;\; 0{,}35;\; 0{,}25)$ theo tỷ lệ ghép đôi hai chiều và độ bền cuộc trò chuyện thực tế.
2. **Hạn chế về tự động hóa vòng đời mô hình (MLOps):** Việc cập nhật checkpoint trọng số mô hình AI hiện vẫn thực hiện bán tự động theo từng phiên bản thư mục gắn vào Docker; chưa có đường ống phản hồi tự động (*human-in-the-loop*) kết nối trực tiếp từ quyết định xử lý báo cáo của quản trị viên sang quy trình tái huấn luyện và kiểm định hồi quy định kỳ.
3. **Hạn chế về hạ tầng lưu trữ và khả năng mở rộng ngang ở quy mô lớn:**
   - Tệp đa phương tiện hiện được lưu trên ổ đĩa cục bộ (Docker Volume `uploads_data`) của một máy chủ VPS duy nhất, chưa chuyển sang lưu trữ đối tượng phân tán (Object Storage như MinIO/S3) kết hợp CDN và cơ chế đường dẫn có thời hạn (*presigned URL*) để tối ưu băng thông khi lượng truy cập tăng mạnh.
   - Socket.IO đang chạy trên một tiến trình máy chủ `msn_server` đơn lẻ, chưa tích hợp Redis Adapter hay hàng đợi thông điệp (như RabbitMQ/Kafka) cho các tác vụ phân tích AI bất đồng bộ ở lưu lượng cao; phân hệ quảng cáo (schema `advertisement`) mới dừng ở thiết kế cơ sở dữ liệu nền tảng.
   - Một số tiện ích nâng cao như xử lý truyền phát video thích ứng (HLS) trên bảng tin và thông báo đẩy mức hệ điều hành (Web Push / FCM) khi người dùng đóng trình duyệt chưa được triển khai đầy đủ.
4. **Hạn chế về phạm vi kiểm thử trên thiết bị thực và điều kiện mạng phức tạp:** Phần lớn quá trình kiểm thử giao diện và cuộc gọi WebRTC được thực hiện trên trình duyệt máy tính kết hợp mô phỏng kích thước di động và mạng Wi-Fi/cục bộ; chưa đánh giá sâu chất lượng cuộc gọi WebRTC trên nhiều dòng điện thoại thật qua mạng di động 4G/5G hoặc tường lửa NAT nghiêm ngặt cần máy chủ TURN chuyên dụng.

## 4.3. Hướng phát triển

Từ những kết quả đã đạt được và các hạn chế đã phân tích, nhóm đề xuất lộ trình phát triển hệ thống trong giai đoạn tiếp theo theo ba hướng trọng tâm:

1. **Nâng cao chất lượng mô hình AI và xây dựng quy trình MLOps khép kín:**
   - Bổ sung tập dữ liệu tiếng Việt về đe dọa bạo lực ẩn ý, quấy rối gián tiếp và ngôn ngữ mỉa mai; mở rộng Mô hình 1 sang phân tích ngữ cảnh chuỗi 3–5 tin nhắn gần nhất thay vì xét câu đơn lẻ, kết hợp hiệu chuẩn ngưỡng xác suất riêng cho hai hành động `WARN` và `MASK`.
   - Cải thiện Mô hình 2 bằng kỹ thuật *early stopping* quanh Epoch 3–4, *label smoothing* và tích hợp đặc trưng biểu tượng cảm xúc (emoji) nhằm nâng Macro-F1 vượt mốc 68%.
   - Triển khai thử nghiệm trực tuyến (*Online A/B Testing*) khi mở rộng tập người dùng thật (tuân thủ nghiêm cơ chế `ai-consent` và ẩn danh hóa theo Nghị định 13/2023/NĐ-CP) để tối ưu trọng số Hybrid GraphRAG dựa trên tỷ lệ tương hợp thực và tỷ lệ duy trì trò chuyện sau 24 giờ; đồng thời xây dựng vòng phản hồi từ kiểm duyệt viên (*human-in-the-loop*) giúp tái huấn luyện và đánh giá hồi quy tự động trước khi cập nhật checkpoint.
2. **Hoàn thiện tính năng nâng cao và mở rộng đa nền tảng:**
   - Bổ sung thông báo đẩy (Web Push / Firebase Cloud Messaging) khi người dùng đóng trình duyệt, nâng cấp xử lý phát video mượt mà trên bảng tin và Story, mở rộng đồng bộ thời gian thực cho bài viết và bình luận mới, cũng như hoàn thiện phân hệ xác minh danh tính người dùng thật (xác thực ảnh chân dung) để nâng cao độ tin cậy của cộng đồng hẹn hò.
   - Phát triển ứng dụng di động đa nền tảng (React Native hoặc Flutter) tái sử dụng toàn bộ hệ thống REST API và Socket.IO hiện có, tối ưu trải nghiệm thao tác vuốt hẹn hò, nhắn tin và gọi video trên điện thoại thông minh.
3. **Nâng cấp hạ tầng sẵn sàng vận hành ở quy mô lớn (Production-grade):**
   - Chuyển đổi tầng lưu trữ tệp đa phương tiện từ Docker Volume cục bộ sang Object Storage (MinIO hoặc Amazon S3) kết hợp CDN và *presigned URL* cho tệp riêng tư.
   - Tích hợp Redis Adapter cho Socket.IO để mở rộng ngang nhiều bản sao máy chủ `msn_server`, bổ sung hàng đợi thông điệp cho các tác vụ suy luận AI nền và triển khai cụm máy chủ STUN/TURN riêng (Coturn) bảo đảm độ ổn định cho cuộc gọi WebRTC trên mọi môi trường mạng.
   - Hoàn thiện quy trình tích hợp – triển khai liên tục (CI/CD), hệ thống thu thập log tập trung và giám sát tài nguyên/độ trễ thời gian thực (Prometheus + Grafana) cho cả ứng dụng web lẫn dịch vụ AI.

## 4.4. Kết chương

Chương 4 đã tổng kết toàn diện các kết quả đạt được của đồ án tốt nghiệp về cả lý thuyết, phân tích thiết kế, cài đặt nghiệp vụ, triển khai hệ thống AI hợp nhất tự chủ nội bộ và kiểm chứng thực nghiệm trên máy chủ triển khai. Đồng thời, nhóm đã nhìn nhận khách quan các giới hạn kỹ thuật còn tồn tại về dữ liệu thực tế, mô hình ngôn ngữ tiếng Việt và khả năng mở rộng hạ tầng, từ đó xác lập định hướng phát triển cụ thể cho các phiên bản tiếp theo. Những kết quả đạt được khẳng định tính đúng đắn, tính khả thi và giá trị ứng dụng thực tiễn của hướng tiếp cận kết hợp mạng xã hội, hẹn hò an toàn và trí tuệ nhân tạo có khả năng giải thích.

---

## PHẦN 9: DANH SÁCH TÀI LIỆU THAM KHẢO CHUẨN HÓA & BẢN ĐỒ CHÈN TRÍCH DẪN `[1]`–`[32]`

### 9.1. Danh sách Tài liệu tham khảo đã chuẩn hóa
*(Đã gỡ bỏ `[10] VFND`, `[11] ViEcomRec`, `[30] MinIO` vốn không sử dụng trong cài đặt thực tế; bổ sung `[10] Multilingual-E5`, `[11] ONNX Runtime`, `[12] Gemma 3` khớp với `AI của Phát.docx` và codebase.)*

1. **[1]** Thủ tướng Chính phủ (2020), *Quyết định số 749/QĐ-TTg ngày 03/06/2020 phê duyệt “Chương trình Chuyển đổi số quốc gia đến năm 2025, định hướng đến năm 2030”*, Cổng Thông tin điện tử Chính phủ Việt Nam.
2. **[2]** Chính phủ Việt Nam (2023), *Nghị định số 13/2023/NĐ-CP ngày 17/04/2023 về bảo vệ dữ liệu cá nhân*, Cổng Thông tin điện tử Chính phủ Việt Nam.
3. **[3]** McKinsey & Company (2018), *“Unlocking success in digital transformations”*, McKinsey & Company.
4. **[4]** Lin Li, Ang Li, Bibo Hao, Zengda Guan, Tingshao Zhu (2014), *“Predicting Active Users' Personality Based on Micro-Blogging Behaviors”*, PLOS ONE.
5. **[5]** Raymond Fisman, Sheena S. Iyengar, Emir Kamenica, Itamar Simonson (2006), *“Gender Differences in Mate Selection: Evidence From a Speed Dating Experiment”*, The Quarterly Journal of Economics.
6. **[6]** Dat Quoc Nguyen, Anh Tuan Nguyen (2020), *“PhoBERT: Pre-trained language models for Vietnamese”*, Findings of the Association for Computational Linguistics: EMNLP 2020, tr. 1037–1042.
7. **[7]** Vong Anh Ho, Duong Huynh-Cong Nguyen, Danh Hoang Nguyen, Linh Thi-Van Pham, Duc-Vu Nguyen, Kiet Van Nguyen, Ngan Luu-Thuy Nguyen (2020), *“Emotion Recognition for Vietnamese Social Media Text”*, Computational Linguistics (PACLING), CCIS vol. 1230, Springer, tr. 319–333.
8. **[8]** Son T. Luu, Kiet Van Nguyen, Ngan Luu-Thuy Nguyen (2021), *“A Large-Scale Dataset for Hate Speech Detection on Vietnamese Social Media Texts”*, 34th International Conference on Industrial, Engineering and Other Applications of Applied Intelligent Systems (IEA/AIE 2021).
9. **[9]** Luan Thanh Nguyen, Kiet Van Nguyen, Ngan Luu-Thuy Nguyen (2021), *“Constructive and Toxic Speech Detection for Open-Domain Social Media Comments in Vietnamese”*, IEA/AIE 2021.
10. **[10]** Liang Wang, Nan Yang, Xiaolong Huang, Linjun Yang, Rangan Majumder, Furu Wei (2024), *“Multilingual E5 Text Embeddings: A Technical Report”*, arXiv preprint arXiv:2402.05672.
11. **[11]** ONNX Runtime Developers, *ONNX Runtime: Cross-platform, high performance ML inferencing and training accelerator*, trang web onnxruntime.ai.
12. **[12]** Gemma Team, Google DeepMind (2025), *“Gemma 3 Technical Report”*, arXiv preprint arXiv:2503.19786.
13. **[13]** Patrick Lewis, Ethan Perez, Aleksandra Piktus và cộng sự (2020), *“Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks”*, Advances in Neural Information Processing Systems (NeurIPS 2020).
14. **[14]** Adam Paszke, Sam Gross, Francisco Massa và cộng sự (2019), *“PyTorch: An Imperative Style, High-Performance Deep Learning Library”*, Advances in Neural Information Processing Systems (NeurIPS 2019).
15. **[15]** Thomas Wolf, Lysandre Debut, Victor Sanh và cộng sự (2020), *“Transformers: State-of-the-Art Natural Language Processing”*, Proceedings of EMNLP 2020: System Demonstrations, tr. 38–45.
16. **[16]** Grand View Research (2025), *“Online Dating Market Size, Share & Trends Analysis Report”*, trang web grandviewresearch.com.
17. **[17]** DataReportal (2025), *“Digital 2025: Vietnam”*, DataReportal (hợp tác cùng We Are Social và Meltwater).
18. **[18]** Ken Research (2025), *“Vietnam Online Dating Application Market”*, trang web kenresearch.com.
19. **[19]** Tinder (2025), *“Face Check & Photo Verification”*, Tinder Help Center & Newsroom.
20. **[20]** Meta, *“Facebook Dating & Secret Crush”*, Facebook Help Center.
21. **[21]** Meta Open Source, *Tài liệu chính thức React (React Documentation)*, trang web react.dev.
22. **[22]** OpenJS Foundation, *Tài liệu chính thức Node.js (Node.js Documentation)*, trang web nodejs.org.
23. **[23]** OpenJS Foundation, *Tài liệu chính thức Express (Express.js Documentation)*, trang web expressjs.com.
24. **[24]** The PostgreSQL Global Development Group, *Tài liệu chính thức PostgreSQL (PostgreSQL Documentation)*, trang web postgresql.org.
25. **[25]** Redis Ltd., *Tài liệu chính thức Redis (Redis Documentation)*, trang web redis.io.
26. **[26]** Docker Inc., *Tài liệu chính thức Docker và Docker Compose (Docker Documentation)*, trang web docs.docker.com.
27. **[27]** F5, Inc., *Tài liệu chính thức NGINX (NGINX Documentation)*, trang web nginx.org.
28. **[28]** Socket.IO, *Tài liệu chính thức Socket.IO (Socket.IO Documentation)*, trang web socket.io.
29. **[29]** Sequelize, *Tài liệu chính thức Sequelize ORM (Sequelize Documentation)*, trang web sequelize.org.
30. **[30]** World Wide Web Consortium (W3C), *Đặc tả kỹ thuật WebRTC: Real-Time Communication in Browsers*, trang web w3.org.
31. **[31]** Neo4j, Inc., *Tài liệu chính thức cơ sở dữ liệu đồ thị Neo4j (Neo4j Documentation)*, trang web neo4j.com.
32. **[32]** Sebastián Ramírez, *Tài liệu chính thức FastAPI (FastAPI Documentation)*, trang web fastapi.tiangolo.com.

### 9.2. Bản đồ vị trí chèn trích dẫn `[1]`–`[32]` trong thân bài
*(Đảm bảo 100% tài liệu tham khảo đều được trích dẫn tối thiểu một lần trong nội dung báo cáo.)*

| Mã trích dẫn | Vị trí chính xác cần chèn trong báo cáo |
| :-: | :--- |
| **`[1]`** | Lời mở đầu — Mục 1 (Đặt vấn đề): thay `(Thủ tướng Chính phủ, 2020)` bằng `[1]` ngay sau câu mục tiêu kép chuyển đổi số quốc gia. |
| **`[2]`** | Chương 1 — Mục 1.2 (Khung phân tích hành vi): chèn `[2]` ngay sau `Nghị định 13/2023/NĐ-CP về việc bảo vệ dữ liệu cá nhân [2]`. Có thể dẫn lại ở Chương 4 (Mục 4.1). |
| **`[3]`** | Lời mở đầu — Mục 1 (Đặt vấn đề): thay `(McKinsey & Company, 2018)` bằng `[3]`. |
| **`[4]`** | Chương 1 — Mục 1.2 (Khung phân tích hành vi): thay `(Lin Li và các cộng sự, 2014)` bằng `[4]`. |
| **`[5]`** | Chương 1 — Mục 1.2 hoặc 1.4.2c (Tính tương thích hai chiều trong ghép đôi): chèn `[5]` khi đề cập bài toán lựa chọn bạn đời hai chiều (*reciprocal mate selection*). |
| **`[6]`** | Chương 1 — Mục 1.4.4.1a: chèn `[6]` ngay sau lần đầu giới thiệu nền tảng `PhoBERT-base [6]`. |
| **`[7]`** | Chương 1 — Mục 1.4.2b & 1.4.4.2a: chèn `[7]` ngay sau `bộ dữ liệu tiêu chuẩn tiếng Việt UIT-VSMEC [7]`. |
| **`[8]`, `[9]`** | Chương 1 — Mục 1.4.4.1a: chèn `[8], [9]` ngay sau `phát hiện ngôn từ thù ghét tiếng Việt (ViHSD [8], UIT-ViCTSD [9])`. |
| **`[10]`** | Chương 1 — Mục 1.4.2c & 1.4.4.3: chèn `[10]` ngay sau `mô hình Multilingual-E5-Small [10]`. |
| **`[11]`** | Chương 1 — Mục 1.4.4.3 / 1.4.5: chèn `[11]` ngay sau `nén sang định dạng ONNX INT8 chạy qua ONNX Runtime [11]`. |
| **`[12]`** | Chương 3 — Mục 3.4.5c: chèn `[12]` ngay sau `Gemma 3 270M Instruct Q8_0 [12]`. |
| **`[13]`** | Chương 1 — Mục 1.4.1b / 1.4.4.3: chèn `[13]` khi giới thiệu cơ chế truy xuất tăng cường sinh (*RAG / Hybrid GraphRAG*) `[13]`. |
| **`[14]`, `[15]`** | Chương 1 — Mục 1.4.4.2b / 1.4.5 & Chương 3 — Bảng công cụ: chèn `[14]` sau `PyTorch` và `[15]` sau `Hugging Face Transformers`. |
| **`[16]`** | Chương 2 — Mục 2.1.1a: chèn `[16]` sau câu `12,1 tỷ USD trong năm 2025 và có thể đạt 21,4 tỷ USD vào năm 2033 [16]`. |
| **`[17]`** | Lời mở đầu (sau số liệu 76,2 triệu) & Chương 2 — Mục 2.1.1b: chèn `[17]` sau câu `79,8 triệu người sử dụng Internet ... 76,2 triệu người dùng mạng xã hội [17]`. |
| **`[18]`** | Chương 2 — Mục 2.1.1b: chèn `[18]` sau câu `35 triệu USD trong năm 2024 và có thể đạt 57,3 triệu USD vào năm 2030 [18]`. |
| **`[19]`** | Chương 2 — Mục 2.1.2a (Tinder): chèn `[19]` sau câu giới thiệu tính năng xác minh ảnh và `Face Check [19]`. |
| **`[20]`** | Chương 2 — Mục 2.1.2b (Facebook Dating): chèn `[20]` sau câu giới thiệu `Facebook Dating` và `Secret Crush [20]`. |
| **`[21]`** | Chương 1 — Mục 1.3 (Công nghệ Frontend): chèn `[21]` ngay sau đoạn giới thiệu `ReactJS [21]`. |
| **`[22]`, `[23]`** | Chương 1 — Mục 1.3 (Công nghệ Backend): chèn `[22]` sau `Node.js [22]` và `[23]` khi giới thiệu `Express [23]`. |
| **`[24]`, `[25]`** | Chương 1 — Mục 1.3 (Công nghệ CSDL): chèn `[24]` sau `PostgreSQL [24]` và `[25]` sau `Redis [25]`. |
| **`[26]`** | Chương 1 — Mục 1.3 (DevOps và hạ tầng): chèn `[26]` sau `Docker [26]` và Docker Compose. |
| **`[27]`** | Chương 2 — Mục 2.3.1d hoặc Chương 3 — Mục 3.1.1: chèn `[27]` khi giới thiệu `Nginx [27]` đóng vai trò reverse proxy. |
| **`[28]`, `[29]`** | Chương 3 — Mục 3.1.1 / 3.2.2: chèn `[28]` sau `Socket.IO [28]` và `[29]` sau `Sequelize ORM [29]`. |
| **`[30]`** | Chương 2 — Mục 2.3.2c (Hiệu năng gọi âm thanh và gọi video): chèn `[30]` sau `WebRTC [30]`. |
| **`[31]`** | Chương 1 — Mục 1.4.2b / 1.4.4.3: chèn `[31]` khi giới thiệu cơ sở dữ liệu đồ thị `Neo4j 5 [31]`. |
| **`[32]`** | Chương 1 — Mục 1.4.3 hoặc Chương 3 — Mục 3.1.1 / 3.2.2: chèn `[32]` khi giới thiệu microservice `FastAPI [32]`. |
