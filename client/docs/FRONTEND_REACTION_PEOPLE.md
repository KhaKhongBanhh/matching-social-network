# Danh sách người bày tỏ cảm xúc

Triển khai local 2026-11-09. Chưa commit/push/merge/deploy trong task này.

## Hành vi

- Bấm cụm icon hoặc tổng cảm xúc dưới bài để mở danh sách. Dùng chung
  trên bảng tin, hồ sơ, chi tiết và bài đã lưu qua PostCard/ReactionSummary.
- Hộp thoại giữa màn hình trên desktop; dạng sheet ở cạnh dưới trên mobile.
  Tab Tất cả và đủ 6 loại có số đếm mới nhất từ API. Mỗi dòng có avatar,
  tên, icon cảm xúc; tên trống có fallback. Bấm dòng mở đúng hồ sơ, đóng
  hộp thoại; bản thân người xem có nhãn Bạn và link /profile.
- Mỗi lần mở đọc mới; mỗi trang 20 dòng, nút Xem thêm, làm mới và trạng thái
  tải/rỗng/lỗi/thử lại. Tab cuộn ngang trên màn hình nhỏ. Đổi tab bắt đầu lại
  trang 1 và cuộn danh sách lên đầu. Làm mới giữ bộ lọc đang chọn.
- Tab có role/selected/controls; Arrow Left/Right, Home/End chọn tab.
  Native dialog giữ nội dung nền inert, khóa cuộn; bổ sung vòng Tab/Shift+Tab
  rõ ràng. Escape, nút đóng và click nền ngoài đóng rồi trả focus về nút mở.
  Chuyển sang cửa sổ/tab ứng dụng rồi trở lại sẽ đối chiếu lại các trang đã tải.
  Danh sách đang mở tự đồng bộ cảm xúc qua socket, giữ filter và vị trí cuộn.

## API và trạng thái

- Dùng GET `/api/v1/posts/:postId/reactions?type=LOVE&page=1&limit=20` đã có.
  Bỏ type để lấy tất cả. Không thêm endpoint, dependency hoặc migration.
- Backend kiểm tra quyền xem bài ở mỗi GET. Bổ sung tie-break reaction_id
  DESC sau createdAt DESC để các dòng cùng timestamp có thứ tự ổn định;
  controller trả Cache-Control: private, no-store cho danh sách được xử lý.
- Service kiểm tra post ID, type, page/limit và payload: user-card fields,
  loại khớp bộ lọc, số đếm nguyên không âm/tổng, pagination metadata.
  Summary sparse của backend được chuẩn hóa các loại thiếu thành 0.
  Không đưa các field dư như email vào state của danh sách.
- Mỗi hộp thoại/account/post có store riêng, không cache bền vững. Đổi tab,
  làm mới hoặc đóng hủy request trước; phản hồi muộn bị bỏ qua theo job và
  AbortSignal. Load-more trùng được gộp; dedup theo user_id, giữ dòng xuất
  hiện đầu trong thứ tự mới nhất của danh sách. Không sửa reaction khi xem.
- Lỗi tải thêm giữ danh sách/trang cũ để thử lại đúng trang tiếp. Lỗi đọc
  từ đầu xóa danh sách cũ. 401/403/404 xóa cả tên, số đếm, pagination và hiện
  trạng thái không khả dụng. Logout/đổi account unmount dialog/dispose store.

## File chính

- `src/features/reactions/ReactionPeopleDialog.jsx`: UI và vòng focus.
- `reactionPeopleService.js`, `reactionPeopleStore.js`, `reaction-people.css`.
- `src/features/feed/ReactionSummary.jsx`: nút mở và lazy import hộp thoại;
  `PostCard.jsx`: truyền postId/viewerId cho mọi collection.
- `server/modules/content/services/post.service.js`,
  `controllers/post.controller.js`: thứ tự ổn định và header GET.
- `tests/reactionPeople.test.js`, `scripts/reactionPeopleIntegration.cjs`.

## Kiểm chứng

- 352/352 client tests, ESLint và production build đạt. 12 test mới bao gồm
  request/response, filter/page sai, counts sparse, tải thêm/dedup/retry,
  đổi tab khi request còn pending, refresh, quyền mất và dispose/reopen/
  đổi user. Build có cảnh báo main chunk 503.29 kB sau minify; dialog tải
  qua chunk riêng, chưa làm đợt tối ưu bundle chung trong task này.
- `node scripts/reactionPeopleIntegration.cjs` trong client: HTTP qua Vite,
  API và PostgreSQL thật với 7 QA account. Đủ 6 loại, tên/user/row DB, thứ tự
  timestamp trùng và 3 trang không trùng, auth/validation/header, shared
  feed/profile/detail/saved, store round-trip, đổi/gỡ/refresh và tab rỗng.
  PUBLIC/FRIENDS/PRIVATE, unfriend, chặn với tác giả cả hai chiều, đổi quyền
  khi đã tải và soft-delete đều kiểm tra; không còn tên/số đếm khi bị từ chối.
- Chrome UI với 26 reactor và 1 tác giả QA: mở từ cả 4 entry point; tải
  20→26 và 6 bộ lọc đúng 6/5/5/5/5/0 dòng. Home/End/ArrowLeft, Tab/Shift+Tab,
  Escape/focus, nút đóng, click backdrop và mở đúng hồ sơ đã kiểm tra.
  Phát hiện/sửa vòng focus khi Shift+Tab ở nút đầu. Nam vẫn giữ phiên cũ.
- Desktop, viewport 390×844 và 320×740: sheet/tabs/scroll/footer, tên dài
  hiển thị đúng; panel scrollWidth bằng clientWidth (375/305), trang không
  tràn ngang. Đổi riêng bài QA sang PRIVATE khi modal mở rồi làm mới:
  0 tên còn hiển thị, số đếm bị xóa, thông báo không khả dụng; khôi phục
  PUBLIC và thử lại tải đúng 20/26. Không có Uncaught error trong tab QA.
- Viewport reset, tab QA đóng. Dọn đủ 27 account/profile và post/reaction/
  saved/notification/log QA. Sau UI, 16 số đếm và 16 hash toàn bảng nghiệp vụ
  khớp trước thử (bao gồm NotificationDeliveryLog), dữ liệu cũ giữ nguyên.
- Ảnh reaction-people-desktop/mobile-390/mobile-320/unavailable.png, hash
  reaction-people-data-before/after.json và runtime logs nằm ở visualization
  session `01a1b555-b208-7961-b0b5-d2005ff482eb`; không ghi token/password.

## Giới hạn

Chưa nghiệm thu trên điện thoại thật hoặc trình đọc màn hình. Các ca mạng
lỗi và phản hồi đảo thứ tự kiểm tra qua unit store; UI đã thử quyền mất/
khôi phục, chưa ngắt mạng thật. Danh sách dùng offset: dữ liệu thay đổi ở
phiên khác có thể dịch trang; frontend dedup, tự đọc lại sau hint và có Làm mới
để đọc từ đầu. Card và dialog cùng nhận hint nhưng GET riêng theo phiên người xem.

## Bổ sung realtime — 2026-11-09

Đã tự đồng bộ các trang đang mở, giữ filter/scroll, về 0 vẫn giữ dialog;
thêm lại hiện dòng mới. Logout/mất quyền/response cũ được xử lý. Hai user/
nhiều tab, desktop/390/320 đạt UI; 368 client tests, 15 backend tests và
integration thật đạt, dọn QA/24 số đếm và hash khớp. Chi tiết:
[FRONTEND_POST_REACTIONS_REALTIME.md](FRONTEND_POST_REACTIONS_REALTIME.md).
