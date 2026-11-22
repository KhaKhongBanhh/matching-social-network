# Sửa và xóa bài của chính mình

Hoàn thành local 2026-11-03 trên `codex/frontend-post-actions`, từ `2390d49`.
Backend fix riêng: `4004f37`. Chưa push/merge; không thay đổi migrations hoặc AI.

## Cách dùng và luồng

Vào `/feed`, mở dấu ba chấm ở góc phải bài của mình. Bài người khác không có menu
này; backend vẫn kiểm tra quyền cho mọi request.

- **Chỉnh sửa bài viết:** dialog điền sẵn nội dung, quyền xem và media hiện có.
  Có thể giữ/gỡ/giữ lại media cũ và chọn ảnh mới. Gỡ media chỉ có hiệu lực sau Lưu.
  Ảnh mới có preview và nút gỡ; object URLs được thu hồi khi gỡ/unmount.
- **Lưu:** validate 10.000 Unicode code points; tổng media giữ lại + ảnh mới tối đa
  10; ảnh mới JPEG/PNG/GIF/WebP, không rỗng, tối đa 10 MB/file. Bài phải còn chữ
  hoặc media. Gửi multipart PUT, chỉ cập nhật card sau response hợp lệ, giữ vị trí
  theo thời gian đăng. Hủy bỏ draft sửa, giữ nguyên bài đã lưu.
- **Lỗi:** giữ nội dung và File trong RAM. Lỗi mạng/timeout/response không hợp lệ
  khóa ghi tiếp. “Tải bản đã lưu” GET trạng thái rồi thay draft bằng bản server,
  bỏ ảnh mới chưa xác nhận theo thông báo trên nút. Không tự replay PUT/DELETE.
  Cờ cần kiểm tra nằm cùng draft, tồn tại qua rời trang hoặc kiểm tra phiên tạm
  thời, tránh gửi lại upload khi quay lại. Logout/phiên kết thúc xóa draft.
- **Xóa bài viết:** dialog focus “Giữ lại”, cảnh báo bài và bình luận sẽ mất khỏi
  giao diện. Chỉ bỏ card sau API xác nhận. GET 404 cũng loại card mất quyền/đã xóa.
  Draft sửa và draft bình luận của bài được dọn sau xóa. Backend xóa mềm, giữ dữ liệu
  phụ thuộc; không có khôi phục từ giao diện.

```text
PostCard (own) → PostActions → PostEditDialog / DeleteDialog
                  ↓                       ↓
            postEditDrafts             feedStore
                  RAM                     ↓
                            postService → authSession → API
                            PUT/DELETE /v1/posts/:id
                            GET /v1/posts/:id (kiểm tra)
```

`remove_media_ids` là JSON array của media cũ cần gỡ; `media` chỉ chứa File mới.
Không upload lại media giữ nguyên. Video cũ được giữ/gỡ nhưng không upload video mới.
Một bài chỉ có một mutation post tại một thời điểm; submit cùng loại dùng chung
promise. Feed response cũ được phủ bằng bài sửa/tombstone xóa và số bình luận mới
đã xác nhận. Thay đổi chủ động ở các bài khác vẫn được xử lý độc lập.

## File chính

| File trong `src/features/feed/` | Vai trò |
| --- | --- |
| `PostActions.jsx`, `post-actions.css` | Menu chủ bài, confirm xóa, responsive dialog |
| `PostEditDialog.jsx` | Form sửa, media cũ/mới, validation, reload sau lỗi chưa rõ |
| `postEditValidation.js` | Đếm media giữ lại, chọn ảnh và FormData PUT |
| `postEditDrafts.js` | Draft user/post, cờ upload cần kiểm tra qua unmount |
| `ImagePreview.jsx` | Preview dùng chung composer/editor, thu hồi object URLs |
| `PostCard.jsx` | Gắn menu và khóa LIKE khi post mutation chưa rõ |
| `feedStore.js`, `postService.js` | Edit/delete/check, chống response cũ và kiểm tra ID |
| `feedRuntime.js` | Nối registry vào session lifecycle |

`src/features/comments/commentDrafts.js` thêm dọn draft theo bài sau xóa.
`tests/postActions.test.js` thêm 13 tests. Backend và test HTTP xem
[POST_ACTIONS_FIX.md](../../docs/backend_docs/POST_ACTIONS_FIX.md).

## Đã kiểm tra

- 95/95 unit tests toàn client, ESLint và production build pass.
- `test:feed:integration`: tạo/đọc/LIKE/paging cũ và PUT/DELETE thật, quyền/visibility,
  media replacement/empty validation, rollback file/metadata, media cap đồng thời,
  double delete/hashtag, soft-delete retention, update/delete races. Tài khoản/bài/
  file/hashtag tạm được dọn theo ID riêng của lần chạy.
- `test:comments:integration` pass lại với backend lock mới.
- In-app browser desktop và mobile 390×844: prefill, chặn rỗng, Hủy, chọn PNG thật,
  preview, lưu nội dung/quyền/ảnh và reload vẫn đúng; gỡ/giữ lại/gỡ-lưu ảnh cũ;
  giữ lại ở confirm, xóa bài tạm thành công. Không lỗi runtime, không tràn ngang;
  viewport đã reset. Hai bài thử mới đã xóa mềm, hai bài có sẵn được giữ nguyên.
- Lỗi mạng, dispose và response chồng nhau được mô phỏng ở unit tests; chưa gây
  mất mạng thật trong browser. Chrome extension trước đó bị giới hạn file URL;
  luồng chọn ảnh lần này đã kiểm tra thành công bằng in-app browser.

## Giới hạn

Draft chỉ ở RAM, mất khi reload/đóng tab. Không có autosave, lịch sử sửa, undo xóa,
reorder media hoặc edit version/ETag; sửa từ nhiều thiết bị dùng giá trị commit
cuối cho field được gửi. Chưa triển khai moderation bài người khác trên UI.
`/uploads` vẫn là static public của backend, kể cả media thuộc bài PRIVATE/FRIENDS
hoặc bài xóa mềm. Không xem privacy bài là bảo vệ trực tiếp URL file.

Đề xuất mốc sau: sửa hồ sơ cá nhân, cần duyệt phạm vi trước triển khai.
