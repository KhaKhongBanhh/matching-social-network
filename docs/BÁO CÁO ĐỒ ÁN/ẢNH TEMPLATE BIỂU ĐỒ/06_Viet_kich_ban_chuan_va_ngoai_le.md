# Kịch bản chuẩn và ngoại lệ (cho từng chức năng)

> Tài liệu viết theo mẫu `Kịch bản chuẩn và ngoại lệ (cho từng chức năng).png`, bám sát đúng **12 Use Case** trong biểu đồ Use Case tổng quan của hệ thống và hành vi thực tế của ứng dụng. Có thể chép trực tiếp từng bảng vào mục đặc tả chức năng trong báo cáo Word.

---

## 1. Đăng kí tài khoản

| Mục | Nội dung |
| :--- | :--- |
| Usecase name | Đăng kí tài khoản |
| Description | Cho phép người chưa có tài khoản tạo mới một tài khoản để sử dụng các chức năng mạng xã hội và hẹn hò trên hệ thống. |
| Actor | Người dùng (User) |
| Pre-condition | Người dùng chưa đăng nhập và đang truy cập giao diện ứng dụng có kết nối Internet. |
| Post condition | Tài khoản, hồ sơ người dùng cơ bản và hồ sơ mở rộng mặc định được tạo thành công trong cơ sở dữ liệu; người dùng có thể tiến hành đăng nhập. |
| Flow | 1. Người dùng chọn chức năng Đăng kí tài khoản trên giao diện.<br>2. Hệ thống hiển thị biểu mẫu đăng kí gồm các trường: họ và tên hiển thị, tên đăng nhập (username), email, mật khẩu và xác nhận mật khẩu.<br>3. Người dùng điền đầy đủ các thông tin theo yêu cầu.<br>4. Người dùng nhấn nút Đăng kí.<br>5. Hệ thống kiểm tra định dạng dữ liệu, độ mạnh mật khẩu và kiểm tra xem username hoặc email đã tồn tại hay chưa.<br>6. Hệ thống mã hóa mật khẩu, lưu thông tin tài khoản (Account), người dùng (User) và hồ sơ mặc định (UserProfile) vào cơ sở dữ liệu.<br>7. Hệ thống thông báo đăng kí thành công và chuyển người dùng sang trang đăng nhập. |
| Exception | 5a. Hệ thống thông báo lỗi: "Vui lòng điền đầy đủ các trường bắt buộc" nếu người dùng bỏ trống họ tên, username, email hoặc mật khẩu.<br>5b. Hệ thống thông báo lỗi định dạng nếu email không hợp lệ, mật khẩu không đủ độ dài quy định hoặc mật khẩu xác nhận không khớp.<br>5c. Hệ thống thông báo lỗi: "Username đã được sử dụng" hoặc "Email đã được sử dụng" nếu thông tin đã tồn tại trên hệ thống.<br>5d. Hệ thống thông báo tạm giới hạn thao tác nếu người dùng gửi yêu cầu đăng kí quá nhiều lần liên tiếp trong thời gian ngắn. |

---

## 2. Đăng nhập hệ thống

| Mục | Nội dung |
| :--- | :--- |
| Usecase name | Đăng nhập hệ thống |
| Description | Cho phép người dùng xác thực danh tính bằng tài khoản đã đăng kí để truy cập vào các chức năng của mạng xã hội và hẹn hò. |
| Actor | Người dùng (User) |
| Pre-condition | Người dùng đã có tài khoản ở trạng thái hoạt động (is_active = true) trên hệ thống. |
| Post condition | Phiên đăng nhập được khởi tạo thành công (cấp access token và lưu refresh token); hệ thống chuyển người dùng tới trang bảng tin chính. |
| Flow | 1. Người dùng chọn chức năng Đăng nhập.<br>2. Hệ thống hiển thị biểu mẫu đăng nhập gồm hai trường email và mật khẩu.<br>3. Người dùng nhập email và mật khẩu tài khoản của mình.<br>4. Người dùng nhấn nút Đăng nhập.<br>5. Hệ thống kiểm tra giới hạn tần suất yêu cầu, kiểm tra tính hợp lệ của dữ liệu nhập vào, đối chiếu email và mật khẩu đã mã hóa trong cơ sở dữ liệu.<br>6. Hệ thống kiểm tra trạng thái hoạt động của tài khoản, tạo access token, lưu refresh token vào cơ sở dữ liệu và gửi cookie phiên về trình duyệt.<br>7. Hệ thống kết nối phiên thời gian thực (Socket.IO) và chuyển hướng người dùng đến trang bảng tin chính. |
| Exception | 5a. Hệ thống thông báo lỗi: "Vui lòng điền đầy đủ thông tin" nếu người dùng để trống email hoặc mật khẩu.<br>5b. Hệ thống thông báo lỗi: "Email hoặc mật khẩu không đúng" nếu không tìm thấy tài khoản hoặc mật khẩu không trùng khớp.<br>5c. Hệ thống thông báo lỗi: "Tài khoản đã bị vô hiệu hóa" nếu tài khoản đang bị quản trị viên khóa.<br>5d. Hệ thống thông báo tạm khóa đăng nhập trong 1 phút nếu nhập sai hoặc gửi yêu cầu quá 5 lần trong 1 phút. |

---

## 3. Xem thông báo

| Mục | Nội dung |
| :--- | :--- |
| Usecase name | Xem thông báo |
| Description | Cho phép người dùng theo dõi danh sách các thông báo phát sinh từ hoạt động tương tác (kết bạn, cảm xúc bài viết, bình luận, tin nhắn, cuộc gọi, tương hợp hẹn hò hoặc thông báo hệ thống) và đánh dấu đã đọc. |
| Actor | Người dùng (User) |
| Pre-condition | Người dùng đã đăng nhập vào hệ thống. |
| Post condition | Danh sách thông báo được hiển thị đầy đủ, phân biệt rõ trạng thái chưa đọc và đã đọc; số lượng thông báo chưa đọc được cập nhật tương ứng sau khi đọc. |
| Flow | 1. Người dùng nhấn vào biểu tượng chuông thông báo trên thanh điều hướng hoặc mở trang Thông báo.<br>2. Hệ thống truy vấn số lượng thông báo chưa đọc (ưu tiên đọc từ Redis cache, nếu chưa có sẽ truy vấn cơ sở dữ liệu) và danh sách thông báo của người dùng sắp xếp theo thời gian mới nhất.<br>3. Hệ thống hiển thị danh sách thông báo kèm người gửi, nội dung tóm tắt, thời gian và dấu hiệu phân biệt tin chưa đọc.<br>4. Người dùng nhấn chọn một thông báo cụ thể (hoặc chọn Đánh dấu tất cả đã đọc).<br>5. Hệ thống cập nhật trạng thái thông báo sang đã đọc (is_read = true), làm mới bộ đếm chưa đọc trên Redis và đồng bộ trạng thái giữa các tab đang mở.<br>6. Hệ thống điều hướng người dùng tới nội dung tương ứng (chi tiết bài viết, trang lời mời kết bạn, phòng trò chuyện hoặc khu vực hẹn hò). |
| Exception | 2a. Hệ thống hiển thị trạng thái "Chưa có thông báo nào" nếu người dùng chưa phát sinh thông báo.<br>2b. Hệ thống hiển thị thông báo lỗi kết nối và nút Thử tải lại nếu không thể kết nối tới máy chủ.<br>6a. Hệ thống thông báo: "Nội dung không còn khả dụng" nếu bài viết, bình luận hoặc cuộc trò chuyện gắn với thông báo đã bị xóa hoặc bị thu hồi quyền xem. |

---

## 4. Quản lý bạn bè

| Mục | Nội dung |
| :--- | :--- |
| Usecase name | Quản lý bạn bè |
| Description | Cho phép người dùng gửi lời mời kết bạn, xem và chấp nhận hoặc từ chối lời mời đã nhận, hủy lời mời đã gửi, xem danh sách bạn bè, hủy kết bạn và chặn hoặc bỏ chặn người dùng khác. |
| Actor | Người dùng (User) |
| Pre-condition | Người dùng đã đăng nhập vào hệ thống. |
| Post condition | Quan hệ giữa hai người dùng (lời mời kết bạn, quan hệ bạn bè hoặc trạng thái chặn) được cập nhật nhất quán trong cơ sở dữ liệu; thông báo được gửi tới đối phương khi có lời mời hoặc khi chấp nhận kết bạn. |
| Flow | 1. Người dùng mở trang Bạn bè hoặc truy cập trang cá nhân của một người dùng khác.<br>2. Hệ thống kiểm tra trạng thái quan hệ hiện tại giữa hai tài khoản và hiển thị các nút thao tác tương ứng.<br>3. Trường hợp kết bạn: người dùng nhấn nút Kết bạn; hệ thống kiểm tra hai bên chưa chặn nhau, chưa là bạn bè và chưa có lời mời chờ xử lý, sau đó tạo bản ghi lời mời (FriendRequest) ở trạng thái PENDING và gửi thông báo tới người nhận.<br>4. Trường hợp phản hồi lời mời: người nhận mở danh sách lời mời đã nhận và nhấn Chấp nhận (hoặc Từ chối); nếu chấp nhận, hệ thống cập nhật trạng thái lời mời sang ACCEPTED, tạo bản ghi quan hệ bạn bè (Friendship) và gửi thông báo cho người gửi.<br>5. Trường hợp hủy kết bạn hoặc chặn: người dùng chọn Hủy kết bạn hoặc Chặn người dùng và xác nhận; hệ thống xóa bản ghi Friendship, hủy các lời mời đang chờ (nếu có) và tạo bản ghi UserBlock khi thực hiện chặn.<br>6. Hệ thống cập nhật lại giao diện danh sách bạn bè, danh sách lời mời hoặc danh sách chặn tương ứng. |
| Exception | 3a. Hệ thống từ chối thao tác và thông báo: "Không thể kết bạn với chính mình" hoặc "Không thể gửi lời mời kết bạn" nếu một trong hai bên đã chặn nhau.<br>3b. Hệ thống thông báo: "Hai bạn đã là bạn bè" hoặc "Lời mời kết bạn đã được gửi trước đó" nếu quan hệ hoặc lời mời đang tồn tại.<br>4a. Hệ thống thông báo: "Lời mời kết bạn không tồn tại hoặc đã được xử lý trước đó" nếu người gửi đã hủy lời mời trước khi người nhận bấm Chấp nhận.<br>5a. Hệ thống thông báo lỗi nếu người dùng không có quyền thực hiện thao tác trên lời mời hoặc bản ghi không tồn tại. |

---

## 5. Tương tác với bài viết

| Mục | Nội dung |
| :--- | :--- |
| Usecase name | Tương tác với bài viết |
| Description | Cho phép người dùng xem bảng tin, đăng tải bài viết mới (văn bản, hình ảnh, video), chỉnh sửa hoặc xóa bài viết của mình, bày tỏ cảm xúc với bài viết và thực hiện bình luận (bao gồm Use Case Quản lý bình luận). |
| Actor | Người dùng (User) |
| Pre-condition | Người dùng đã đăng nhập vào hệ thống. |
| Post condition | Bài viết được hiển thị, tạo mới, cập nhật hoặc đánh dấu xóa trong cơ sở dữ liệu; trạng thái cảm xúc của người dùng được lưu lại và đồng bộ thời gian thực tới những người đang xem bài viết. |
| Flow | 1. Người dùng truy cập trang Bảng tin hoặc trang cá nhân.<br>2. Hệ thống lọc danh sách bài viết theo quyền riêng tư (PUBLIC, FRIENDS, PRIVATE), loại trừ các tài khoản bị chặn và hiển thị bài viết kèm media, số lượng cảm xúc và số bình luận.<br>3. Trường hợp đăng bài viết mới: người dùng nhập nội dung, chọn ảnh/video đính kèm (nếu có), chọn phạm vi hiển thị và nhấn Đăng; hệ thống lưu tệp đa phương tiện, tạo bản ghi Post cùng các bản ghi PostMedia rồi hiển thị bài viết mới lên đầu danh sách.<br>4. Trường hợp sửa hoặc xóa bài viết: chủ bài viết chọn Sửa (cập nhật nội dung, quyền riêng tư hoặc media) hoặc chọn Xóa và xác nhận; hệ thống kiểm tra quyền sở hữu và cập nhật bài viết (xóa mềm bằng is_deleted = true).<br>5. Trường hợp bày tỏ cảm xúc: người dùng chọn một trong 6 loại cảm xúc (LIKE, LOVE, HAHA, WOW, SAD, ANGRY) hoặc nhấn lại để gỡ; hệ thống cập nhật bản ghi PostReaction trong giao dịch, phát tín hiệu đồng bộ qua Socket.IO và gửi thông báo tới tác giả nếu là lượt thả cảm xúc mới.<br>6. Trường hợp người dùng muốn trao đổi nội dung dưới bài viết, hệ thống gọi sang chức năng Quản lý bình luận (`<<Include>>`). |
| Exception | 3a. Hệ thống thông báo lỗi: "Bài viết phải có nội dung hoặc ít nhất 1 hình ảnh/video" nếu người dùng đăng bài trống.<br>3b. Hệ thống thông báo lỗi nếu số lượng tệp vượt mức cho phép, tệp sai định dạng hoặc vượt quá dung lượng quy định (10MB).<br>4a. Hệ thống thông báo lỗi: "Bạn không có quyền sửa/xóa bài viết này" nếu người thao tác không phải tác giả bài viết.<br>5a. Hệ thống thông báo: "Bài viết không tồn tại hoặc bạn không có quyền xem" nếu bài viết đã bị xóa, bị đổi sang riêng tư hoặc tác giả đã chặn người xem. |

---

## 6. Quản lý bình luận

| Mục | Nội dung |
| :--- | :--- |
| Usecase name | Quản lý bình luận |
| Description | Cho phép người dùng xem danh sách bình luận trên bài viết, viết bình luận mới, trả lời bình luận khác, cũng như chỉnh sửa hoặc xóa bình luận của chính mình. |
| Actor | Người dùng (User) |
| Pre-condition | Người dùng đã đăng nhập và có quyền xem bài viết chứa bình luận. |
| Post condition | Bình luận mới, nội dung bình luận đã chỉnh sửa hoặc trạng thái xóa mềm của bình luận được lưu vào cơ sở dữ liệu; thông báo được gửi tới tác giả bài viết hoặc tác giả bình luận cha khi có bình luận mới. |
| Flow | 1. Người dùng mở khu vực bình luận của một bài viết.<br>2. Hệ thống kiểm tra quyền xem bài viết và hiển thị danh sách các bình luận gốc kèm số lượng phản hồi (ẩn bình luận từ những tài khoản có quan hệ chặn).<br>3. Trường hợp viết bình luận mới hoặc trả lời: người dùng nhập nội dung vào ô bình luận (nếu trả lời sẽ gắn parent_comment_id của bình luận cha) và nhấn Gửi.<br>4. Hệ thống kiểm tra bài viết còn tồn tại và hợp lệ, lưu bản ghi Comment vào cơ sở dữ liệu và gửi thông báo tới chủ bài viết (hoặc chủ bình luận cha).<br>5. Trường hợp sửa hoặc xóa bình luận: người tạo bình luận chọn Sửa để cập nhật nội dung, hoặc người tạo/chủ bài viết chọn Xóa và xác nhận; hệ thống kiểm tra quyền thao tác rồi cập nhật nội dung hoặc đánh dấu is_deleted = true.<br>6. Hệ thống cập nhật lại luồng bình luận hiển thị ngay trên giao diện. |
| Exception | 3a. Hệ thống thông báo lỗi: "Nội dung bình luận không được để trống" hoặc cảnh báo vượt quá độ dài cho phép nếu dữ liệu nhập không hợp lệ.<br>4a. Hệ thống thông báo lỗi: "Bình luận cha không tồn tại hoặc không thuộc bài viết này" nếu bình luận đang trả lời đã bị xóa trước đó.<br>4b. Hệ thống thông báo: "Bài viết không tồn tại hoặc bạn không có quyền xem" nếu bài viết vừa bị xóa hoặc chuyển sang chế độ riêng tư.<br>5a. Hệ thống từ chối và thông báo không có quyền nếu người dùng cố sửa hoặc xóa bình luận không thuộc quyền quản lý của mình. |

---

## 7. Chỉnh sửa thông tin cá nhân

| Mục | Nội dung |
| :--- | :--- |
| Usecase name | Chỉnh sửa thông tin cá nhân |
| Description | Cho phép người dùng xem và cập nhật thông tin hồ sơ cá nhân gồm họ tên, ngày sinh, giới tính, phần giới thiệu, nơi sinh sống, học vấn, công việc, sở thích, ảnh đại diện, ảnh bìa và mức độ riêng tư của trang cá nhân. |
| Actor | Người dùng (User) |
| Pre-condition | Người dùng đã đăng nhập vào hệ thống. |
| Post condition | Thông tin mới trên bảng User và UserProfile cùng ảnh đại diện/ảnh bìa mới (nếu có) được lưu thành công và hiển thị đồng nhất trên toàn ứng dụng. |
| Flow | 1. Người dùng truy cập trang cá nhân và chọn chức năng Chỉnh sửa hồ sơ.<br>2. Hệ thống tải và hiển thị thông tin hiện tại của người dùng từ bảng User và UserProfile.<br>3. Người dùng cập nhật các thông tin mong muốn (họ tên, ngày sinh, giới tính, tiểu sử, địa chỉ, website, số điện thoại, tình trạng quan hệ, học vấn, công việc, danh sách sở thích, quyền riêng tư PUBLIC/FRIENDS/PRIVATE) hoặc chọn tải lên ảnh đại diện/ảnh bìa mới.<br>4. Người dùng nhấn nút Lưu thay đổi.<br>5. Hệ thống kiểm tra tính hợp lệ của các trường nhập liệu và định dạng/dung lượng tệp ảnh (nếu có tải ảnh lên).<br>6. Hệ thống xử lý tối ưu ảnh đại diện/ảnh bìa (nếu thay đổi), lưu tệp mới, cập nhật dữ liệu trong cơ sở dữ liệu và dọn tệp ảnh cũ.<br>7. Hệ thống thông báo cập nhật thành công và hiển thị thông tin hồ sơ mới trên trang cá nhân. |
| Exception | 5a. Hệ thống thông báo lỗi nếu họ tên hiển thị bị bỏ trống, ngày sinh không hợp lệ, định dạng đường dẫn website/số điện thoại sai hoặc vượt quá số ký tự cho phép.<br>5b. Hệ thống thông báo lỗi tải ảnh nếu tệp chọn không phải định dạng ảnh được hỗ trợ hoặc vượt quá dung lượng cho phép.<br>6a. Hệ thống giữ nguyên dữ liệu cũ và thông báo lỗi lưu nếu xảy ra sự cố kết nối máy chủ hoặc ghi tệp thất bại. |

---

## 8. Tương tác với câu chuyện (story)

| Mục | Nội dung |
| :--- | :--- |
| Usecase name | Tương tác với câu chuyện (story) |
| Description | Cho phép người dùng đăng tải câu chuyện dạng ảnh hoặc video có thời hạn hiển thị 24 giờ, xem câu chuyện của bạn bè, ghi nhận lượt xem, xem danh sách người đã xem câu chuyện của mình và xóa câu chuyện tự đăng. |
| Actor | Người dùng (User) |
| Pre-condition | Người dùng đã đăng nhập vào hệ thống. |
| Post condition | Câu chuyện mới được tạo với thời điểm hết hạn sau 24 giờ; lượt xem của bạn bè được ghi nhận vào bảng StoryViewer; câu chuyện bị xóa không còn hiển thị với người khác. |
| Flow | 1. Người dùng truy cập thanh Câu chuyện (Story) trên giao diện bảng tin.<br>2. Hệ thống tải danh sách câu chuyện còn hiệu lực (expires_at > thời điểm hiện tại) của chính người dùng và bạn bè, nhóm theo từng người đăng.<br>3. Trường hợp đăng câu chuyện mới: người dùng nhấn Tạo câu chuyện, chọn tệp hình ảnh hoặc video, nhập chú thích tùy chọn và nhấn Đăng; hệ thống lưu tệp vào kho lưu trữ, tạo bản ghi Story với thời hạn 24 giờ và hiển thị lên thanh Story.<br>4. Trường hợp xem câu chuyện: người dùng nhấn vào biểu tượng câu chuyện của một người bạn; hệ thống kiểm tra quyền xem (là bạn bè và không bị chặn), phát nội dung ảnh/video và ghi nhận lượt xem vào bảng StoryViewer.<br>5. Trường hợp quản lý câu chuyện của mình: chủ câu chuyện có thể mở danh sách người đã xem hoặc nhấn Xóa để gỡ câu chuyện trước khi hết 24 giờ. |
| Exception | 3a. Hệ thống thông báo lỗi: "Vui lòng chọn hình ảnh hoặc video cho story" nếu người dùng chưa chọn tệp media.<br>3b. Hệ thống thông báo lỗi nếu tệp không đúng định dạng ảnh/video hoặc vượt quá dung lượng cho phép.<br>4a. Hệ thống thông báo: "Story không tồn tại hoặc đã hết hạn" nếu câu chuyện đã quá 24 giờ, đã bị chủ nhân xóa hoặc hai người không còn là bạn bè.<br>5a. Hệ thống từ chối truy cập nếu người dùng cố xem danh sách người xem hoặc xóa câu chuyện không phải của mình. |

---

## 9. Nhắn tin, gọi điện

| Mục | Nội dung |
| :--- | :--- |
| Usecase name | Nhắn tin, gọi điện |
| Description | Cho phép người dùng tạo và quản lý cuộc trò chuyện (1-1 hoặc nhóm), gửi và nhận tin nhắn văn bản/hình ảnh/tệp thời gian thực, chỉnh sửa hoặc thu hồi tin nhắn, và thực hiện cuộc gọi âm thanh hoặc gọi video qua WebRTC. |
| Actor | Người dùng (User) |
| Pre-condition | Người dùng đã đăng nhập; hai bên không chặn nhau; đối với hội thoại hẹn hò thì trạng thái tương hợp phải đang hoạt động. |
| Post condition | Tin nhắn hoặc tệp đính kèm được lưu vào cơ sở dữ liệu và gửi thời gian thực qua Socket.IO tới các thành viên; nhật ký cuộc gọi (CallLog) ghi nhận đúng trạng thái và thời lượng cuộc gọi. |
| Flow | 1. Người dùng mở trang Tin nhắn và chọn một cuộc hội thoại có sẵn (hoặc tạo mới hội thoại 1-1 / nhóm chat).<br>2. Hệ thống kiểm tra tư cách thành viên, tải lịch sử tin nhắn và tham gia phòng trò chuyện trên Socket.IO.<br>3. Trường hợp nhắn tin: người dùng nhập nội dung hoặc chọn ảnh/video/tệp đính kèm và nhấn Gửi; hệ thống kiểm tra quyền truy cập, lưu tệp (nếu có) và bản ghi Message vào cơ sở dữ liệu, phát sự kiện `new_message` tới phòng hội thoại và tạo thông báo cho các thành viên khác.<br>4. Trường hợp chỉnh sửa hoặc thu hồi tin nhắn: người gửi chọn Sửa hoặc Thu hồi tin nhắn của mình; hệ thống cập nhật nội dung hoặc đánh dấu thu hồi và đồng bộ ngay tới các bên.<br>5. Trường hợp gọi điện / gọi video: người dùng nhấn biểu tượng Gọi thoại hoặc Gọi video; hệ thống tạo bản ghi CallLog ở trạng thái khởi tạo và phát sự kiện `incoming_call` tới người nhận qua Socket.IO.<br>6. Khi người nhận bấm Nghe máy, hệ thống cập nhật CallLog sang trạng thái ANSWERED, hai thiết bị trao đổi tín hiệu SDP và ICE Candidate qua Socket.IO để thiết lập kênh truyền WebRTC trực tiếp.<br>7. Khi một bên nhấn Kết thúc cuộc gọi, hệ thống ngắt kết nối WebRTC, cập nhật trạng thái CallLog sang ENDED cùng thời lượng cuộc gọi. |
| Exception | 1a. Hệ thống thông báo: "Không thể mở hội thoại với người dùng này" nếu một trong hai bên đã chặn nhau.<br>3a. Hệ thống không cho phép gửi nếu tin nhắn rỗng và không có tệp đính kèm, hoặc tệp đính kèm sai định dạng/quá dung lượng.<br>3b. Hệ thống khóa khung nhập tin nhắn và chuyển hội thoại sang chế độ chỉ đọc nếu đó là cuộc trò chuyện hẹn hò đã bị hủy tương hợp.<br>6a. Nếu người nhận bấm Từ chối hoặc không bắt máy, hệ thống cập nhật CallLog sang DECLINED hoặc MISSED và thông báo lại cho người gọi.<br>6b. Hệ thống thông báo lỗi thiết bị nếu trình duyệt không được cấp quyền truy cập micro hoặc camera khi thực hiện cuộc gọi. |

---

## 10. Chức năng hẹn hò

| Mục | Nội dung |
| :--- | :--- |
| Usecase name | Chức năng hẹn hò |
| Description | Cho phép người dùng xây dựng hồ sơ hẹn hò riêng biệt, thiết lập bộ lọc tiêu chí tìm kiếm, xem danh sách gợi ý tương thích có hỗ trợ học máy, thực hiện thao tác vuốt chọn (Bỏ qua, Thích, Thích nổi bật), tự động ghép đôi khi hai bên cùng thích, trò chuyện hẹn hò và hủy tương hợp. |
| Actor | Người dùng (User) |
| Pre-condition | Người dùng đã đăng nhập, tài khoản đang hoạt động và đủ từ 18 tuổi trở lên theo ngày sinh trên hồ sơ. |
| Post condition | Hồ sơ hẹn hò, bộ lọc tiêu chí, lượt vuốt hoặc bản ghi tương hợp được lưu thành công; khi hai bên cùng thích nhau, hệ thống tự động tạo bản ghi DatingMatch, mở cuộc trò chuyện hẹn hò riêng và gửi thông báo cho cả hai phía. |
| Flow | 1. Người dùng truy cập khu vực Hẹn hò trên thanh điều hướng.<br>2. Nếu chưa có hồ sơ hẹn hò, người dùng tạo hồ sơ gồm phần giới thiệu, khu vực sinh sống và tải lên ảnh/video hẹn hò (tối đa 6 tệp, chọn 1 ảnh chính), đồng thời thiết lập bộ lọc tiêu chí (độ tuổi, giới tính quan tâm, khoảng cách tối đa).<br>3. Hệ thống lọc các hồ sơ hẹn hò đang bật hiển thị, chưa từng vuốt, không bị chặn và thỏa mãn điều kiện hai chiều, sau đó kết hợp mô hình gợi ý tương thích để xếp hạng và hiển thị từng thẻ hồ sơ gợi ý.<br>4. Người dùng xem thông tin hồ sơ gợi ý và chọn một thao tác: Bỏ qua (LEFT), Thích (RIGHT) hoặc Thích nổi bật (SUPER).<br>5. Hệ thống lưu tương tác vào bảng SwipeInteraction. Nếu thao tác là RIGHT hoặc SUPER, hệ thống kiểm tra xem đối phương trước đó đã thích lại người dùng hay chưa.<br>6. Nếu hai bên đã thích nhau, hệ thống tự động tạo bản ghi DatingMatch, khởi tạo cuộc hội thoại hẹn hò riêng (gắn dating_match_id) kèm tin nhắn hệ thống mở đầu, gửi thông báo DATING_MATCH cho cả hai và hiển thị hộp thoại chúc mừng Tương hợp.<br>7. Trong danh sách tương hợp, người dùng có thể nhấn Nhắn tin để trò chuyện hoặc chọn Hủy tương hợp để chấm dứt kết nối (giữ lịch sử tin nhắn ở chế độ chỉ đọc). |
| Exception | 2a. Hệ thống từ chối kích hoạt và thông báo không đủ điều kiện nếu người dùng chưa cập nhật ngày sinh hoặc dưới 18 tuổi.<br>2b. Hệ thống thông báo lỗi: "Hồ sơ Hẹn hò chứa tối đa 6 ảnh hoặc video" nếu tải vượt giới hạn cho phép, hoặc báo lỗi nếu khoảng tuổi/khu vực không hợp lệ.<br>3a. Hệ thống hiển thị thông báo hết hồ sơ gợi ý phù hợp và gợi ý mở rộng bộ lọc nếu không tìm thấy ứng viên thỏa điều kiện.<br>5a. Hệ thống thông báo lỗi giới hạn: "Bạn đã dùng hết lượt Thích nổi bật hôm nay" nếu người dùng đã sử dụng hết hạn mức SUPER trong ngày.<br>5b. Hệ thống thông báo hồ sơ không còn khả dụng nếu đối phương vừa ẩn hồ sơ hẹn hò hoặc chặn người dùng. |

---

## 11. Đăng nhập quản trị viên

| Mục | Nội dung |
| :--- | :--- |
| Usecase name | Đăng nhập quản trị viên |
| Description | Cho phép quản trị viên xác thực bằng tài khoản có vai trò ADMIN để truy cập vào khu vực quản trị và giám sát hệ thống. |
| Actor | Quản trị viên (Admin) |
| Pre-condition | Tài khoản quản trị viên đã được cấp phát trên hệ thống với vai trò ADMIN, đang ở trạng thái hoạt động và có hồ sơ AdminProfile tương ứng. |
| Post condition | Phiên làm việc của quản trị viên được khởi tạo thành công; hệ thống chuyển hướng tới trang quản trị (Admin Dashboard). |
| Flow | 1. Quản trị viên truy cập trang đăng nhập khu vực quản trị.<br>2. Hệ thống hiển thị biểu mẫu đăng nhập gồm trường email và mật khẩu.<br>3. Quản trị viên nhập email và mật khẩu tài khoản quản trị.<br>4. Quản trị viên nhấn nút Đăng nhập.<br>5. Hệ thống kiểm tra tính đầy đủ của dữ liệu, đối chiếu tài khoản và mật khẩu mã hóa trong bảng Account.<br>6. Hệ thống xác minh tài khoản có vai trò là ADMIN, đang hoạt động (is_active = true) và đọc danh sách quyền hạn từ bảng AdminProfile.<br>7. Hệ thống cấp access token chứa quyền ADMIN, lưu refresh token phiên đăng nhập và chuyển hướng quản trị viên vào giao diện bảng điều khiển quản trị. |
| Exception | 5a. Hệ thống thông báo lỗi: "Vui lòng điền đầy đủ thông tin" nếu bỏ trống email hoặc mật khẩu.<br>5b. Hệ thống thông báo lỗi: "Email hoặc mật khẩu không đúng" nếu thông tin xác thực không khớp.<br>6a. Hệ thống từ chối truy cập và thông báo: "Tài khoản không có quyền quản trị" nếu tài khoản đăng nhập có vai trò là USER thông thường.<br>6b. Hệ thống thông báo: "Tài khoản quản trị đã bị vô hiệu hóa" nếu tài khoản đang ở trạng thái bị khóa. |

---

## 12. Quản lý cho quản trị viên

| Mục | Nội dung |
| :--- | :--- |
| Usecase name | Quản lý cho quản trị viên |
| Description | Cho phép quản trị viên theo dõi danh sách tài khoản, xem xét các báo cáo vi phạm từ người dùng và các nội dung bị AI đánh dấu độc hại, từ đó thực hiện biện pháp xử lý phù hợp (bỏ qua, ẩn/xóa nội dung, điều chỉnh điểm tin cậy Trust Score hoặc khóa/mở khóa tài khoản). |
| Actor | Quản trị viên (Admin) |
| Pre-condition | Quản trị viên đã đăng nhập thành công bằng tài khoản có vai trò ADMIN và được cấp quyền xử lý tương ứng trong AdminProfile. |
| Post condition | Trạng thái báo cáo vi phạm, nội dung vi phạm, điểm tin cậy (TrustScore) hoặc trạng thái hoạt động của tài khoản được cập nhật trong cơ sở dữ liệu; người dùng liên quan nhận được thông báo kết quả xử lý. |
| Flow | 1. Quản trị viên mở mục Kiểm duyệt nội dung và Quản lý tài khoản trên giao diện quản trị.<br>2. Hệ thống kiểm tra quyền quản trị và truy vấn danh sách báo cáo đang chờ xử lý (UserReport có status = PENDING) cùng danh sách nội dung bị mô hình AI cảnh báo/chặn (AiCensorshipLog).<br>3. Quản trị viên chọn một trường hợp cụ thể để xem chi tiết nội dung bị báo cáo, lý do báo cáo, nhãn phân loại cùng độ tin cậy từ AI và điểm tin cậy hiện tại (TrustScore) của tài khoản vi phạm.<br>4. Quản trị viên lựa chọn biện pháp xử lý dựa trên quy định cộng đồng: bỏ qua báo cáo (DISMISSED), ẩn/xóa nội dung vi phạm, giảm điểm tin cậy hoặc tạm khóa/khóa tài khoản (is_active = false).<br>5. Quản trị viên nhấn Xác nhận xử lý.<br>6. Hệ thống cập nhật trạng thái bản ghi UserReport, thực hiện thao tác tương ứng trên Post, TrustScore và Account, đồng thời tạo thông báo hệ thống (Notification) gửi tới người dùng bị xử lý.<br>7. Hệ thống cập nhật lại danh sách hàng đợi kiểm duyệt và hiển thị thông báo đã xử lý thành công. |
| Exception | 2a. Hệ thống từ chối truy cập (403 Forbidden) nếu phiên đăng nhập hết hạn hoặc quản trị viên không có quyền thực hiện nghiệp vụ tương ứng.<br>3a. Hệ thống thông báo: "Báo cáo không tồn tại hoặc đã được quản trị viên khác xử lý" nếu trạng thái bản ghi đã thay đổi trước khi thao tác.<br>5a. Hệ thống yêu cầu nhập lý do xử lý nếu quản trị viên chọn khóa tài khoản hoặc xóa nội dung mà để trống ghi chú lý do.<br>6a. Hệ thống hoàn tác giao dịch và thông báo lỗi nếu quá trình cập nhật cơ sở dữ liệu gặp sự cố. |
