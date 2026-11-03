# Avatar và ảnh bìa

Hoàn thành local 2026-11-03, branch `codex/frontend-profile-media` từ `8131c4d`.
Backend ở `722efeb`; frontend lưu commit riêng. Chưa push/merge/deploy.

## Cách dùng

Vào `/profile`. Phần đầu hồ sơ có ảnh bìa ngang và avatar tròn. Mỗi ảnh có luồng
riêng **Đổi → Chọn ảnh → Preview → Lưu ảnh/Hủy**. Khi chưa chọn ảnh mới hoặc ảnh
chưa đọc được, Lưu bị khóa. Gỡ ảnh có dialog xác nhận, focus ban đầu ở **Giữ lại**;
gỡ avatar trở về chữ viết tắt, gỡ cover trở về placeholder. Hủy không sửa server.

Ảnh JPEG/PNG/WebP tối đa 5 MiB. Backend giải mã ảnh tĩnh, giới hạn 20 MP/10.000 px
mỗi chiều, tự xoay theo EXIF, lấy phần giữa và lưu WebP mới: avatar tối đa 512×512,
cover 1600×600, không phóng to ảnh nhỏ. Không có kéo chỉnh vùng crop trong mốc này.
URL `/uploads` là ảnh công khai; dialog thông báo rõ điều này. Ảnh legacy base64
không tự migrate; có thể thay/gỡ, fallback khi frontend không đọc được URL cũ.

## Luồng dữ liệu

```text
MyProfilePage → ProfileMediaPanel / PhotoDialog
                   ↓ File trong RAM + Object URL preview
             profileMediaStore → useAuth / AuthProvider hiện tại
                   ↓                    ↓
          profileMediaDrafts     authSession.updateUserMedia
                               PUT multipart / DELETE account/me/avatar|cover
                                        ↓
                             xác nhận user ID + URL/null
                                        ↓
                             patch đúng field trong session
                                        ↓
                     header / profile / composer / own post-comment avatar
```

- Controller dùng API của AuthProvider đang hiển thị và được thay khi API phiên
  thay đổi, tránh giữ binding của phiên cũ. Request có AbortSignal/generation và
  kiểm tra account/user ID; response của phiên cũ không được publish.
- Chỉ publish ảnh sau xác nhận; PATCH session đúng `avatar_url` hoặc `cover_url`.
  Basic-profile PUT cũng chỉ patch field thực sự gửi, tránh ghi đè ảnh mới bằng
  DTO cũ. Revision guard ngăn GET/refresh đến muộn ghi đè user vừa xác nhận.
- Một media mutation ở một thời điểm, cùng thao tác dùng chung promise. Form hồ sơ
  và media khóa nhau trong lúc lưu; mỗi slot có draft File/needsCheck riêng.
- 4xx giữ File để sửa/thử lại. Network/timeout/invalid response hoặc rời trang giữa
  request giữ cờ cần kiểm tra. Không replay PUT/DELETE; **Tải ảnh đã lưu** GET user
  rồi bỏ File đang chọn theo thông báo. Hủy không bỏ cờ chưa rõ kết quả.
- Draft RAM theo user/kind, giữ qua navigation/temporary auth error, xóa khi logout/
  guest/đăng nhập lại; mất khi reload/đóng tab. Object URL được thu hồi khi đổi File
  hoặc unmount. Own post/comment dùng current session thay avatar/name từ DTO cache;
  không khôi phục URL ảnh vừa bị gỡ. Tài khoản khác giữ nguyên dữ liệu author của nó.

## File chính

| File | Vai trò |
| --- | --- |
| `features/profile/ProfileMediaPanel.jsx`, `profile-media.css` | Cover/avatar, dialog, preview, confirm, responsive/focus |
| `profileMediaValidation.js` | MIME, File size và slot labels |
| `profileMediaDrafts.js`, `profileMediaStore.js` | RAM draft, mutation/dedup/reconcile/abort |
| `profileRuntime.js`, `MyProfilePage.jsx` | Session lifecycle và nối workspace |
| `features/auth/session.js`, `useAuth.js` | Auth-bound media requests, identity/revision guard và patch slot |
| `services/currentAuthor.js` | Avatar/name của chính chủ dùng session hiện tại |
| `feed/PostCard.jsx`, `comments/CommentItem.jsx` | Dùng currentAuthor cho DTO đang hiển thị |
| `tests/profileMedia.test.js` | 12 media validation/draft/race/session/current-author tests |

## Đã kiểm tra

- Client **122/122 tests**, lint/build pass; server **5 image tests + 6 auth tests** pass.
- `test:profile-media:integration`: HTTP/DB thật với user tạm, assets WebP, input
  invalid/oversized/MIME spoof, ownership/foreign-file protection, forced PUT/DELETE
  rollback, concurrent same/different slots và 3 upload/delete races, repeated delete,
  legacy clear. Frontend session upload/remove, basic edit không ghi đè ảnh và restore
  cũng pass. Cleanup chỉ user/file của lần chạy.
- Auth/profile integration pass lại; feed integration pass sau thay đổi partial-file
  cleanup trong fileStorage. Không thay đổi giới hạn upload post/video.
- In-app browser desktop/mobile 390×844: chọn PNG thật, preview/Lưu avatar và cover,
  hai ảnh còn sau reload, header/profile cùng URL đã load. Avatar composer/post/comment
  của user tạm đều cùng URL; xác nhận Giữ lại/Hủy, gỡ avatar/cover và fallback. Mobile
  không tràn ngang, reset viewport. Đã dọn user/post/comment/token thử và xác nhận
  folder ảnh riêng trống sau gỡ; hồ sơ/bài/ảnh demo có sẵn giữ nguyên.
- Acceptance browser được kiểm tra sau reload dev; trong quá trình chỉnh module có
  cảnh báo HMR tạm thời đã hết sau reload/build. Lỗi mạng/timeout và stale responses
  được mô phỏng trong unit tests; chưa cắt mạng thật ở browser.
- Screenshot ngoài repo: `profile-media-desktop.png`, `profile-media-mobile.png`
  trong workspace visualizations của chat.

Backend/cleanup/giới hạn: [PROFILE_MEDIA_API.md](../../docs/backend_docs/PROFILE_MEDIA_API.md).
Không có version/ETag hoặc đồng bộ realtime giữa tab/thiết bị; khi nhiều thiết bị
cùng đổi ảnh, bản commit cuối quyết định giá trị server. File cleanup sau commit
là best-effort, cần policy dọn orphan khi storage/process gặp sự cố. Npm audit vẫn
còn 14 advisories của dependency có sẵn; sharp không nằm trong danh sách đó.
