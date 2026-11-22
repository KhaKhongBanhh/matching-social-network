# Trang Bạn bè

Hoàn thành local **2026-11-04**, branch `codex/frontend-friends` từ `d8bd388`.
Backend fix `3738335`; frontend lưu commit riêng. Chưa push/merge/deploy.
Không dependency hoặc schema migration mới, giữ nguyên công việc AI.

## Phạm vi

`/friends?tab=friends|received|sent|search`, đi qua RequireAuth:

| Tab | Thao tác |
| --- | --- |
| Bạn bè | Danh sách, lọc tên, sắp xếp gần đây/theo tên, hủy kết bạn có xác nhận |
| Lời mời đã nhận | Chấp nhận/từ chối, lời nhắn từ server |
| Lời mời đã gửi | Xem/hủy lời mời |
| Tìm người | Tìm tên/username, gửi lời mời và thao tác theo trạng thái hiện tại |

Trang có avatar/fallback initials, tên/username khi API cung cấp, trạng thái, loading,
rỗng/không có kết quả/lỗi/thử lại. Mỗi tab tải theo yêu cầu và phân trang 12 mục/lần,
dedup theo user ID. Tìm trong bạn bè tối đa 100 Unicode code points, tìm người 200;
tìm người chỉ gọi API khi có từ khóa. Nhập rồi submit/Enter; không gọi mỗi phím gõ.
Số cạnh tab chỉ xuất hiện khi đã tải được tổng của tab, không đoán số chưa biết.
Lời mời mới từ UI không kèm lời nhắn tùy chỉnh trong mốc này.

## Luồng và trạng thái

```text
FriendsPage → useAuth.request của AuthProvider đang hiển thị
     ↓               ↓
friendsStore → friendsService → authSession.request → Vite /api → Express/DB
     ↓
list → normalize DTO / kiểm tra meta → thẻ user + trạng thái quan hệ

click → GET friends/status/:userId → kiểm tra trạng thái/ID → POST|PUT|DELETE
     ↓ xác nhận đúng người gửi/nhận/request/friendship
patch trạng thái + xóa cache các tab → tải lại tab hiện tại từ trang 1

mất response/500/invalid confirmation → friendsMemory[userId][targetId]
     ↓ thao tác ghi bị khóa cho target, không tự replay
Kiểm tra trạng thái → GET → cập nhật quan hệ/resolve cờ → tải lại danh sách
```

- Search API có ACCEPTED/PENDING_SENT/PENDING_RECEIVED, được map về trạng thái
  FRIENDS/REQUEST_SENT/REQUEST_RECEIVED. Search không trả request/friendship ID;
  luôn GET status trước ghi. ID đã biết từ card cũ phải khớp bản mới, tránh xử lý
  một lời mời/quan hệ vừa được thay bằng row khác. Khi khác, báo xem lại trạng thái.
- Một mutation ở một thời điểm, cùng action/target dùng chung promise. Button bị
  khóa khi bận. Known 4xx/RETRY_REQUIRED cho phép thao tác thủ công tiếp; network,
  timeout, HTTP 5xx, invalid response hoặc abort sau bắt đầu ghi giữ cờ chưa rõ.
  GET trước ghi lỗi không bị hiểu nhầm là đã gửi mutation.
- Cờ chưa rõ giữ trong RAM theo viewer/target qua navigation và auth error tạm;
  guest/logout/login xóa. Cờ và bộ lọc mất khi reload, danh sách tải lại từ server
  và mỗi mutation vẫn GET preflight. 404 status được hiểu là target unavailable;
  không phân biệt bị chặn, inactive hoặc đã xóa để mở thao tác trái quyền.
- Controller theo view/user, không giữ danh sách giữa các tài khoản. Dispose abort
  mọi read/write, response cũ không publish/clear cờ. Query cũ/load-more/GET trước
  mutation không khôi phục danh sách cũ; đổi tab giữa thao tác lỗi vẫn tải tab mới.
- Reload danh sách sau một write thành công bị lỗi chỉ hiện lỗi đọc, không biến
  write đã xác nhận thành lỗi/ghi chưa rõ. Có Làm mới/thử tải thêm.
- Feed vốn tạo store mới mỗi lần vào route và dispose khi rời; quay từ Bạn bè về
  feed tải lại server, nhận đúng quyền FRIENDS. Không thêm shared feed cache/event bus.
- Dialog hủy kết bạn focus **Giữ lại**, Escape/Hủy không gửi DELETE; đóng trả focus
  về nút mở nếu còn, hoặc h1 khi card đã mất. Success status được focus/announce.

## File chính

| File | Vai trò |
| --- | --- |
| `features/friends/FriendsPage.jsx`, `friends.css` | Bốn tab/URL, filter/cards, states, native dialog, responsive/focus |
| `friendsService.js` | Endpoints, whitelist actions, chuẩn hóa DTO, xác nhận identity/IDs/meta |
| `friendsStore.js` | Lazy lists, phân trang, preflight/mutation/reconcile/dedup/abort |
| `friendsMemory.js`, `friendsRuntime.js` | Cờ chưa rõ RAM theo user và vòng đời session |
| `features/auth/useAuth.js`, `app/AppRoutes.jsx` | API của provider hiện tại và route thật |
| `tests/friends.test.js` | 18 tests contract/state/races/session isolation/manual retry |
| `scripts/friendsIntegration.cjs` | HTTP/PostgreSQL thật, service/store và rollback/races |

## Verification

- Client **155/155 tests**, lint/build pass. Backend **15/15** image/auth/details
  unit tests pass. Friends backend được kiểm tra HTTP/DB integration, không tính
  những ca đó vào tổng unit test.
- `npm.cmd run test:friends:integration`: lifecycle, search/pagination, quyền,
  FRIENDS-only posts trước/sau membership, 3 vòng mỗi 6 nhóm race và rollback,
  blocked/inactive, frontend service/store; cleanup scoped. Chi tiết backend ở
  [FRIEND_ACTIONS_FIX.md](../../docs/backend_docs/FRIEND_ACTIONS_FIX.md).
- Feed integration pass lại. Auth integration ban đầu fail vì test cũ cố định
  avatar demo là brand.svg trong khi demo đã được đổi ảnh. Test nay so với dữ liệu
  user hiện tại trong DB (ID/tên/avatar), logout phiên của test trong finally;
  chạy lại pass login/restore/shared refresh/logout/replay 401. Không đặt lại ảnh/
  tên/password demo hoặc thu hồi phiên khác để làm test pass.
- Browser desktop 1280×900: received 2 → accept một/reject một; search hai user,
  trạng thái đúng, gửi → tab sent → reload còn lời mời → cancel; friend list còn
  sau reload, lọc tên/name sort/no-results; Giữ lại giữ friendship/focus opener.
- Mobile 390×844: một cột (card 335 px, page 375 ≤ viewport 390), dialog 337 px,
  focus Giữ lại; unfriend thật giữa fixture, reload danh sách rỗng; tìm bằng Enter,
  gửi lại/cancel, success status focus đúng, không runtime error/warn.
- Đã reset viewport, logout fixture, xác nhận không còn pending/friendship/notification
  của browser test, dọn đúng ba account/user/profile/token/request/search/settings
  thử. Ảnh/hồ sơ/bài/quan hệ demo có sẵn không sửa. Screenshot ngoài repo:
  `friends-desktop.png`, `friends-mobile.png` trong workspace visualizations của chat.
- Mất mạng/timeout/late response được mô phỏng bằng unit tests; chưa cắt mạng thật
  trong browser. Pagination/load-more được kiểm tra bằng unit và HTTP/DB tests;
  browser fixture chỉ có ba user để kiểm tra luồng thao tác.

## Giới hạn và bước tiếp theo

Không realtime/cross-tab sync: Làm mới khi người khác thay đổi. Offset có thể dịch
trang khi người khác ghi, đã dedup và reset trang sau mutation của mình. Tìm người
dùng thứ tự API hiện tại, không phải AI ranking. Chưa có màn hình chặn/bỏ chặn,
hồ sơ người khác, chat hoặc notification UI. Khóa backend không tự sửa duplicate
legacy hoặc bảo vệ writer bỏ qua service. Task kế tiếp đề xuất: xem hồ sơ người
khác với privacy/block và liên kết từ bạn bè/bảng tin, sau khi duyệt plan.
