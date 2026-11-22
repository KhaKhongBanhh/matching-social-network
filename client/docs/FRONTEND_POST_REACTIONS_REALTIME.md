# Đồng bộ cảm xúc bài viết theo thời gian thực

Hoàn tất local 2026-11-09, sau nghiệm thu Hẹn hò. Chưa commit/push/merge/deploy.
Không thêm dependency, migration, cấu hình môi trường hoặc dữ liệu mẫu lâu dài.

## Hành vi

- Thêm/đổi/gỡ cả 6 cảm xúc cập nhật tổng và icon ở các phiên đang xem bài.
  PostCard dùng chung trên feed, hồ sơ, chi tiết và bài đã lưu. Hai tab cùng
  tài khoản cập nhật lựa chọn của chính tài khoản đó; cảm xúc của người khác
  chỉ đổi tổng/icon, không trở thành `my_reaction` của người xem.
- Danh sách đang mở tự đọc lại các trang đã tải, giữ bộ lọc và vị trí cuộn.
  Gộp kết quả rồi thay danh sách một lần; không tự nhảy về tab Tất cả/trang 1.
  Nếu lần đọc đó nhận thêm hint thì thực hiện một lượt đối chiếu tiếp.
  Gỡ cảm xúc cuối cùng giữ dialog/sheet mở với trạng thái rỗng; trigger 0
  được giữ sau lần mở để đóng có thể trả focus và mở lại danh sách.
- Reconnect, quay lại cửa sổ hoặc khôi phục kết nối đọc trạng thái mới từ API.
  Không phát lại thao tác thả cảm xúc khi offline. Mutation chưa rõ kết quả
  vẫn yêu cầu người dùng bấm Kiểm tra trạng thái; hint không tự bỏ khóa đó.
- Bài bị xóa, chuyển quyền không phù hợp, hủy bạn hoặc chặn tác giả được
  kiểm tra lại. Card không còn quyền bị loại; danh sách riêng xóa tên/counts.
  Dialog gắn với card bị loại sẽ đóng cùng card. Không giữ tên từ response cũ.

## Kênh Socket.IO và quyền

Dùng socket đã xác thực của MessageRealtimeProvider, không mở socket thứ hai.
Card gần viewport (rootMargin 500px) và dialog đang mở cùng tham chiếu một
watch theo post ID; rời vùng/đóng/unmount gỡ tham chiếu, lượt cuối unwatch.

- Client gửi `post_reactions_watch {post_id, watch_id}`. Server dùng userId
  từ socket đã xác thực và `getAccessiblePost`, không tin userId trong payload.
- ACK `{post_id, watch_id, available}`; INVALID/BUSY/TEMPORARY hoặc timeout
  không được coi là thành công. Retry subscribe lùi 0,5–5 giây; tối đa 128
  watch và 8 lượt kiểm quyền đồng thời trên một socket. Nonce ngăn unwatch
  cũ hủy lượt mới. Reconnect dựng lại các watch còn dùng, bỏ ACK cũ.
- Sau transaction reaction/visibility/delete đã commit, publisher kiểm tra
  lại quyền từng người đang theo dõi. Event `post_reactions_changed` chỉ có
  `{post_id, kind: 'reactions'|'access'|'unavailable'}`. Không có tên, số đếm,
  loại cảm xúc hay lựa chọn của người thao tác. Mất quyền rời room ngay.
- Hủy bạn phát access hint cho hai người qua kênh đã có; block/unblock đã
  có cùng cơ chế. Client đăng ký lại watch để đối chiếu quyền của mình.
- Client GET bài riêng và GET danh sách bằng phiên của chính mình;
  cả hai trả `Cache-Control: private, no-store`. Không áp state của actor.

Feed gộp hint 60ms theo bài, một GET đang chạy mỗi bài. Hint mới làm response
cũ hết hiệu lực; mutation/refresh tạm dừng đối chiếu, response bỏ qua abort
cũng không được áp lại. Ghi xong thực hiện lượt đọc còn chờ. 401/403/404 của
lượt đọc hiện hành hoặc unavailable hint loại dữ liệu; lỗi tạm thời chờ
hint/focus/reconnect tiếp theo. Không polling định kỳ nội dung bài.

## File chính và lệnh kiểm tra

- `src/features/reactions/postReactionChannel.js`, `usePostReactionUpdates.js`,
  `reactionSync.js`: watch chung, vòng đời và đối chiếu card.
- `src/features/messages/messageRealtime.js`: nối kênh với session/socket sẵn có.
- `src/features/feed/feedStore.js`, `PostCard.jsx`, `ReactionSummary.jsx`;
  `reactions/reactionPeopleStore.js`, `ReactionPeopleDialog.jsx`.
- `server/sockets/postReaction.socket.js`, `sockets/index.js`;
  `server/modules/content/helpers/postReactionEvents.js`, post service/controller
  và friend controller.
- Client: `npm test`, `npm run lint`, `npm run build`,
  `npm run test:reactions:realtime`, `npm run test:reactions:people`.
- Server: `npm run test:reactions:unit`, `npm run test:messages:unit`.

## Đã kiểm chứng

368/368 client tests (16 ca realtime mới), ESLint và production build đạt.
Backend 6 ca watch mới và 9 ca message/socket-auth/media có sẵn đạt. Unit
kiểm tra refcount, retry, ACK muộn, disconnect/dispose, gộp hint, mutation/
abort/quyền cũ, khóa ghi chưa rõ kết quả; danh sách nhiều trang/filter/error/
revocation; giả userId, ID sai, giới hạn, unwatch khi kiểm quyền còn pending.

Integration HTTP + Socket.IO + PostgreSQL thật dùng ba QA riêng và các runtime
frontend thật: đủ 6 loại, toggle/DELETE, hai tab cùng user và user khác, danh
sách đã tải hai trang/giữ filter/rỗng, offline rồi reconnect, private watch
bị từ chối, unfriend/block/visibility/delete, room đã thu quyền không nhận
hint tiếp, transaction rollback không phát event, logout đóng hai runtime.
24 số đếm và hash toàn bảng nghiệp vụ khớp trước/sau cleanup.

Hồi quy `feedIntegration.cjs`, `savedPostsIntegration.cjs`,
`reactionPeopleIntegration.cjs`, `notificationRealtimeIntegration.cjs` đạt.
Bao gồm 24 toggle cạnh tranh, lost response/reconciliation, quyền và rollback.

UI hai QA qua trình duyệt tích hợp và Edge: Bình LOVE → HAHA → gỡ, card An
tự cập nhật mà không refresh; An vẫn chưa chọn. Dialog An mở nhận đổi icon,
filter giữ nguyên khi về 0 rồi hiện lại khi Bình thêm. Phát hiện và sửa
dialog tự unmount ở tổng 0, thử lại đạt. Tab thứ hai của An nhận HAHA rồi
WOW, trong khi Bình vẫn LOVE. Sheet Bình đang mở nhận WOW của An. Desktop,
390×844 và 320×740 đạt; pageWidth/dialogWidth bằng viewport, tab cuộn riêng.
Không console error; viewport reset, đóng các tab QA, giữ tab người dùng.

Fixture UI, thông báo/delivery logs và credentials thử đã dọn; đối chiếu sau
cả các suite hồi quy: 24 số đếm/24 hash bằng baseline. Account36/User34/
Post27/PostReaction28/Notification37, dữ liệu Nam giữ nguyên. Bằng chứng tại
visualization session `01a1b555-b208-7961-b0b5-d2005ff482eb`:
`reaction-realtime-list.png`, `reaction-realtime-mobile-390.png`,
`reaction-realtime-mobile-320.png`, `reaction-ui-before/after.json`,
`reaction-final-after.json`. Không lưu token/password trong báo cáo.

## Giới hạn

Chưa nghiệm thu điện thoại cảm ứng thật, screen reader hoặc ngắt mạng qua UI.
Offline/reconnect được kiểm tra bằng socket thật trong integration; phản hồi
đảo thứ tự/mạng lỗi bằng unit. Danh sách vẫn dùng offset: khi có ghi đồng thời
trong nhiều request trang, có thể dịch dòng tạm thời; dedup và lượt đọc sau
hint/focus/Làm mới đối chiếu lại, chưa có snapshot/cursor version cho list.

Server hiện dùng Socket.IO adapter trong bộ nhớ của một process. Chưa nghiệm
thu nhiều API node/adapter phân tán; muốn triển khai như vậy cần adapter chung
và kiểm thử lại lưu watch/kiểm quyền giữa các node. Hint là best-effort sau
commit, chưa có outbox; hint bị mất được bù khi reconnect/focus/làm mới.
Main bundle hiện khoảng 507,38 kB minify, dialog vẫn lazy-load; chưa tối ưu
bundle trong task này. Realtime bài mới/nội dung sửa và bình luận là phạm vi khác.
