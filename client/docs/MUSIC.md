# Nhạc cho bài viết và Tin 24 giờ

Nguồn: Jamendo API v3, chỉ danh mục có giấy phép CC BY (2.0/2.5/3.0/4.0 quốc tế).
Tài liệu: https://developer.jamendo.com/v3.0/tracks và https://devportal.jamendo.com/api_terms_of_use.

## Sử dụng

- Bài chữ/ảnh: Thêm nhạc → chọn bài → chọn điểm bắt đầu và đoạn 5–30 giây → nghe thử → Dùng đoạn này → đăng. Có thể đổi/gỡ qua sửa bài.
- Tin ảnh: thời gian xem bằng thời lượng đoạn nhạc. Tin không có nhạc giữ hành vi cũ.
- Tin video: nhạc thay âm thanh gốc, đồng bộ theo video, lặp đoạn nếu video dài hơn. Gỡ lựa chọn để dùng video gốc. Không thay đổi file tải lên hoặc cắt thời lượng video.
- Người xem bấm Phát nhạc; không mặc định phát có tiếng. Chuyển tin/đóng viewer sẽ dừng. Khi chuyển tab sẽ tạm dừng.
- Nút nhạc tôn trọng nguồn media khác đang phát; video và nhạc cùng một tin thuộc một nhóm đồng bộ. Không dừng các stream WebRTC đang gọi.
- Credits gồm nghệ sĩ, link bản nhạc trên Jamendo, giấy phép và nhãn đoạn trích.

## Cấu hình server

- `JAMENDO_CLIENT_ID`: cấu hình runtime, không hardcode hoặc commit.
- `MUSIC_MONTHLY_REQUEST_LIMIT`: mặc định 30000; trần cứng 35000 lượt truy vấn/tháng UTC cho client ID này trong app. Bộ đếm không đo các ứng dụng khác dùng cùng ID hoặc lượt streaming tại CDN.
- Redis là bắt buộc khi dùng nhạc: cache metadata 600 giây, coalesce yêu cầu đang chạy, bộ đếm quota atomic và giới hạn 30 yêu cầu endpoint/phút/tài khoản. Thiếu cấu hình hoặc Redis lỗi trả 503, không bỏ qua bộ đếm.
- Debounce tìm kiếm 500 ms; mỗi trang lấy 12 bản ghi từ provider. Backend kiểm tra từng giấy phép, không chỉ tin bộ lọc upstream. Một trang có thể dưới 12 bài sau lọc.
- Tìm và lấy thông tin qua `GET /api/v1/music/tracks?q=&page=1` và `GET /api/v1/music/tracks/:trackId`; đều cần JWT và trả private/no-store.
- API timeout 8 giây, không tự retry. Không chuyển access token của app tới Jamendo. Jamendo nhận từ khóa tìm kiếm và các yêu cầu media khi phát/hiển thị ảnh.
- Audio phát trực tiếp từ HTTPS Jamendo; không tải MP3 vào database hoặc cung cấp tải nhạc offline. Tính năng phụ thuộc provider/CDN và kết nối Internet.

## Dữ liệu và tương thích

Migration `20260032_content_music.js` thêm `content.music_tracks` và ba cột nullable `music_track_id`, `music_start`, `music_duration` vào `posts`/`stories`. Khóa ngoại và CHECK kiểm tra cấu trúc đoạn. Nội dung cũ không có nhạc.

Field multipart `music` là JSON `{ "track_id": "123", "start": 40, "duration": 15 }`. Khi sửa, bỏ field để giữ lựa chọn, gửi JSON `null` để gỡ. Không nhận title/license/audio URL do client nhập. Server kiểm tra track và đoạn trước khi lưu upload. MusicTrack chỉ giữ metadata, không giữ audio URL lâu dài.

Response `music` có metadata, `start`, `clip_duration`; audio URL chỉ lấy khi tìm/nghe thử/phát. Quyền xem bài và tin được áp dụng trước khi trả lựa chọn của người đăng; bản nhạc Jamendo là nguồn công khai, không phải tệp upload riêng của người dùng.

## Kiểm chứng và giới hạn

Unit tests: `client/tests/music.test.js`, `server/tests/music.test.cjs`. QA thực tế của lượt triển khai ở `.local-run/music/` (ngoài Git): PostgreSQL/Redis tạm, migration up/down/up, API Jamendo thật, trình duyệt production build với HTTP fixtures và WAV hỗ trợ Range, phát/tua stream Jamendo thật.

Chưa có kiểm chứng trên Safari/iPhone/Android thật, screen reader hoặc tải nhiều người. Các lỗi nguồn nhạc không được làm mất nội dung ảnh/video. Chưa hỗ trợ upload MP3, lời bài hát, xuất video ghép nhạc hoặc trộn âm thanh gốc. Không cam kết danh mục tương đương nhạc thịnh hành của nền tảng khác.

## VPS

Gói cập nhật nhỏ ở `.local-run/public-demo/vps/runtime/vps-music.tar.gz`; không chứa Client ID hoặc secrets. Theo `DEPLOY_MUSIC.md` trong gói; người vận hành tự SCP và thực hiện từng phase, kiểm tra output trước bước sau. Không chạy lại seed hoặc bộ cài full để cập nhật nhạc. Rollback ứng dụng giữ schema bổ sung để tránh mất dữ liệu nhạc; không tự chạy migration down trên VPS.
