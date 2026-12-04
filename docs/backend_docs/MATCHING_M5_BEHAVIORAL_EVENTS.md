# Gần AI Matching M5 — Behavioral Event Tracking

## Kiến trúc và dữ liệu

Express nhận sự kiện từ nghiệp vụ Hẹn hò và trình duyệt. Validator nội bộ kiểm tra schema v2 và allowlist theo loại. PostgreSQL lưu outbox cùng transaction với swipe mới. Worker Node.js độc lập ghi ledger và feature snapshot. Hạ tầng dùng PostgreSQL và Sequelize hiện có.

| Sự kiện | Điều kiện phát sinh | Dữ liệu đặc thù |
| --- | --- | --- |
| `slate_served` | Một ứng viên thực sự có mặt trong kết quả trả về sau bước đọc lại eligibility | Vị trí, policy, kích thước pool khi biết và xác suất chọn khi xác định được |
| `card_impression` | Ít nhất 50% vùng nhận diện hiện liên tục tối thiểu 500 ms | `attribution: viewport` |
| `detail_open` | Người dùng mở chi tiết từ ô Lượt thích | `attribution: direct_interaction` |
| `swipe_committed` | Giao dịch tạo mới quyết định hoàn tất | Hướng swipe và `direct_interaction` hoặc `unknown` |

Migration `20260021_matching_behavioral_events.js` thêm bốn bảng trong schema `ai_data`.

| Bảng | Khóa và vai trò |
| --- | --- |
| `matching_event_outbox` | PK `(event_id, consent_scope)`. Dữ liệu chờ, lease, số lượt thử, lịch retry và dấu đã xử lý |
| `matching_event_ledger` | Cùng PK. Lưu thời điểm hành vi, tiếp nhận, khả dụng và hết hạn |
| `matching_feature_snapshots` | FK cùng khóa tới ledger với cascade. Lưu feature xếp hạng và hạn riêng |
| `matching_event_metrics` | Tổng hợp vận hành toàn hệ thống với một hàng. Chỉ có bộ đếm và mốc thời gian |

Event lưu ID actor và subject trong DB riêng, ID cặp dẫn xuất, epoch từng người, scope và metadata presentation nếu có. `occurrence_id` gộp một lần quan sát qua các scope. `event_id` phụ thuộc cả epoch của hai người. Kho gửi lại dùng cùng khóa nghiệp vụ. ID swipe lấy từ hàng quyết định vừa tạo. Payload chỉ chứa trường đã cho phép. Các bảng có chỉ mục theo actor, subject và hạn dùng.

Contract ledger nằm ở `contracts/matching/v2/events.json`. `outcomes.reserved.json` mô tả thiết kế cho `match_created`, `human_message_sent`, `unmatched` và `blocked`. Những loại này bị từ chối ở intake M5. Dữ liệu hiện hành không chứa nội dung tin nhắn, mật khẩu, mô tả hồ sơ hoặc danh sách thẻ sở thích.

## Trình duyệt và attribution

Discover gắn observer cho thẻ đang hiển thị. Lượt thích gắn observer cho từng ô và cho vùng ảnh của dialog chi tiết. `IntersectionObserver` đo vùng ảnh nhận diện hoặc ô hồ sơ. Rời viewport, mất focus, ẩn tab hoặc mở modal che vùng đó đặt lại đồng hồ. Modal chi tiết đang mở được phép tự ghi impression. Mở modal và nhận impression là hai thao tác có điều kiện riêng.

Session của tab giữ batch trong 30 phút qua remount hoặc refresh. ID presentation ổn định theo tài khoản, batch, ứng viên và surface, kể cả khi vị trí của ứng viên đổi trong batch. Lần ranking riêng vẫn mang vị trí và slate riêng. Client giữ hàng chờ trong bộ nhớ, retry lỗi mạng, HTTP 408/429 và 5xx trong cửa sổ 5 phút với timestamp ban đầu. Đồng hồ event lấy mốc máy chủ từ response và cộng thời gian đơn điệu trên client.

Token AES-256-GCM có độ dài cố định, mặc định hết hạn sau 24 giờ và ràng buộc account, ứng viên, batch và surface. Server kiểm tra thời gian token và epoch riêng theo scope. Swipe trước 500 ms có thể mang `direct_interaction`; số impression viewport giữ nguyên. Client cũ và token sai hoặc hết hạn vẫn đi qua điều kiện swipe bình thường. Nếu hai người có quyền phù hợp khi swipe không có token hợp lệ, sự kiện được ghi với `unknown`. Thẻ chưa xem hoặc chưa có quyết định giữ trạng thái chưa có nhãn.

## Feature snapshot và exploration

Snapshot chỉ được tạo cho thẻ Discover đã chọn và trả về khi hai người có quyền phù hợp tại thời điểm ranking. Snapshot v2 chứa phiên bản scorer và taxonomy, trạng thái reverse preference có thể là `null`, quan hệ giữa mục tiêu, số sở thích chung và cờ thiếu kê khai. Fallback legacy lưu điểm reverse fit đã dùng và số bạn chung. Ranking time nằm trong snapshot, observation/outcome time nằm trong event, và `available_at` ghi mốc worker làm dữ liệu khả dụng.

Dùng `slate_id`, actor, subject, vị trí, mục đích và epoch hai người để nối với sự kiện served, nhất là với token detail. `request_id` là ID truy vết của nguồn phát và có thể đổi khi lấy lại cùng batch. Snapshot served bất biến cho cùng quyết định. View, swipe và đọc dữ liệu không dựng lại feature từ hồ sơ hiện hành.

Ở policy M4, nếu `limit >= 2` và pool lớn hơn limit, slot cuối dành cho exploration. Xác suất chọn trong phần đuôi kích thước `k` là `1/k` theo cơ chế lấy mẫu M4. Nếu được chọn, xác suất được chỉ định vào slot exploration là 1. Đây là xác suất theo thứ hạng và pool đã tính. UI chỉ render từng thẻ nên lượt thấy slot cuối phụ thuộc vào việc người dùng đi qua các slot trước. Lần hydrate có thể loại thẻ khỏi kết quả và làm vị trí thực trả về thấp hơn slot được chỉ định. Đo `served → impression` và `served → direct_interaction` theo surface, slot và policy. Pilot sau nghiệm thu có thể thử random hóa giữa vài vị trí đã định và ghi riêng propensity chọn/vị trí trước khi đánh giá. M5 dùng đúng chính sách M4.

## Thu hồi, worker và retention

Mọi event cặp yêu cầu grant của cả actor và subject cho chính scope đang xử lý. Hai scope được lưu độc lập. Social scope không được dùng ở M5. Intake, worker và `withEventForUse` dùng khóa participant theo cùng thứ tự với revoke M2. Revoke xóa cả hai vai trò trong outbox và ledger trong transaction, gồm snapshot qua FK. Token cũ giữ epoch gốc và bị từ chối sau revoke hoặc regrant.

Worker claim theo lô bằng `FOR UPDATE SKIP LOCKED`. Lease có token chống worker cũ ghi sau reclaim. Worker kiểm tra lại quyền rồi ghi ledger, snapshot và xác nhận outbox trong cùng transaction. Crash giữa các bước làm rollback, lease hết hạn cho worker khác tiếp tục. Lỗi lặp có backoff và được đếm. API và worker là hai tiến trình riêng. Áp migration trước khi dùng API M5 vì outbox nằm trong transaction swipe. Nếu enqueue lỗi, rollback giữ swipe và outbox nhất quán.

Hạn mặc định dùng lại M2, gồm token 24 giờ, outbox đã xử lý 72 giờ, ledger và bằng chứng tối đa 90 ngày. Chạy cleanup bằng worker mỗi giờ hoặc lệnh retention một lần. Lịch cleanup phối hợp qua khóa advisory trong PostgreSQL. Xóa dữ liệu dẫn xuất ngoài DB và quản trị backup thuộc giai đoạn triển khai tương ứng. M5 hiện có ledger và snapshot, chưa có dataset, model hoặc artifact huấn luyện.

## API

Ví dụ đọc thẻ và nhận token. Phần JSON chỉ trích các trường liên quan đến tracking.

```http
GET /api/v1/dating/suggestions?limit=10&batch=<optional-cursor>
X-Matching-Session: 2c895a14-068e-4087-8d0a-17a2d4035380
```

```json
{
  "success": true,
  "data": [
    {
      "user": { "user_id": "candidate-id" },
      "presentation_id": "mp1.<opaque-token>",
      "presentation_key": "e3eb8e62-b20f-497a-a939-e6ab53f786f4"
    }
  ],
  "meta": {
    "batch": "<cursor>",
    "next_batch": "<next-cursor>",
    "presentation_server_time": "2026-11-26T03:21:00.000Z"
  }
}
```

`GET /api/v1/dating/likes` thêm `detail_presentation_id` và `detail_presentation_key`. Khi gửi event từ detail, dùng surface `INCOMING_LIKES_DETAIL` và token detail tương ứng.

```http
POST /api/v1/dating/events
Content-Type: application/json

{"event_type":"card_impression","subject_id":"candidate-id","surface":"DISCOVER","presentation_id":"mp1.<opaque-token>","occurred_at":"2026-11-26T03:21:00.600Z"}
```

Token và dữ liệu đúng định dạng trả HTTP 202 với body rỗng cho cả trường hợp quyền được cấp và thiếu quyền. Token sai hoặc dữ liệu ngoài allowlist trả 400.

```http
POST /api/v1/dating/swipe
Content-Type: application/json

{"swiped_id":"candidate-id","direction":"LEFT","presentation_id":"mp1.<opaque-token>","surface":"DISCOVER"}
```

```json
{"success":true,"data":{"direction":"LEFT","is_match":false}}
```

Swipe giữ format hiện có. Khi có tương hợp hoặc metadata hạn mức, response dùng các trường M1 tương ứng.

## Vận hành và nghiệm thu

Chạy các lệnh sau trong `server/`. Dùng `NODE_ENV=development` với DB loopback cho Debug CLI, hoặc `NODE_ENV=test` với đủ biến theo `tests/fixtures/matchingTestDatabase.cjs`. Bộ QA yêu cầu DB riêng `gan_matching_m01_test`, tên host loopback `127.0.0.1` và cổng API thử qua `DATING_TEST_API_PORT`.

```powershell
npm.cmd run matching:worker
npm.cmd run matching:worker -- --once
npm.cmd run matching:worker -- --health
npm.cmd run matching:debug -- events
npm.cmd run matching:retention
npm.cmd run test:matching:unit
npm.cmd run test:matching:qa -- all
npm.cmd run test:matching:worker:qa
npm.cmd run matching:debug -- benchmark-tracking --sizes=100,1000,10000 --runs=24 --warmup=3
```

Lệnh `events` trả số logical event theo loại, impression, unknown attribution, duplicate và consent rejection theo bản ghi scope, backlog, độ trễ p50/p95, số hết hạn, coverage và schema version. Health trả mã khác 0 trên heartbeat quá hạn, pending quá cũ, backlog vượt ngưỡng, retry đang chờ hoặc kiểm tra DB thất bại. Gắn lệnh vào hệ thống giám sát của môi trường pilot khi triển khai. Mặc định batch 16, lease 30 giây, poll 1 giây, cảnh báo heartbeat sau 120 giây, backlog từ 1.000 hàng hoặc 300 giây. Mỗi giá trị có biến `MATCHING_WORKER_BATCH`, `MATCHING_WORKER_LEASE_MS`, `MATCHING_WORKER_POLL_MS`, `MATCHING_HEARTBEAT_ALERT_MS`, `MATCHING_BACKLOG_ALERT`, `MATCHING_BACKLOG_AGE_MS` hoặc `MATCHING_CLEANUP_INTERVAL_MS` tương ứng.

Kiểm thử Chrome chạy từ `client/` bằng `node scripts/matchingTrackingBrowser.cjs`. Có thể đặt `PLAYWRIGHT_PACKAGE` tới Playwright Core đã cài và `CHROME_PATH` tới Chrome local. Chrome dùng API fixture cho giao diện. Bộ API QA kiểm tra ledger bằng Express và PostgreSQL thật.

## Kết quả và giới hạn

| Acceptance | Kết quả |
| --- | --- |
| 1–2. Mười thẻ trả về, một impression. Refresh và remount | Chrome kiểm tra request và batch. PostgreSQL xác nhận 10 dòng served, 1 dòng impression kể cả khi gửi song song và lấy lại batch. Unit kiểm tra khi thẻ đổi vị trí |
| 3–4. Swipe retry và token của người khác | Hai request swipe đồng thời cho một quyết định tạo một event. Token sai actor, subject hoặc surface bị từ chối attribution. Unit kiểm tra hết hạn và payload bị sửa |
| 5–6. Crash và hai worker | Tiến trình con thoát sau INSERT ledger và trước COMMIT. DB rollback, lease được thu lại và một trong hai worker claim thành công |
| 7–9. Revoke đồng thời, regrant và xóa hai vai trò | PostgreSQL xác nhận revoke đợi transaction worker, rồi xóa cả outbox, ledger và snapshot. Replay epoch cũ vẫn bị từ chối. Scope độc lập vẫn tồn tại |
| 10–12. Client cũ, snapshot và consent tắt | API swipe cũ hoạt động, snapshot giữ nguyên sau sửa hồ sơ, Discover vẫn trả 10 thẻ khi các quyền tắt |
| 13–14. Retention và xác suất | PostgreSQL xác nhận hạn outbox 72 giờ, hết hạn ledger/snapshot và dedup khi outbox đã dọn. Golden M4 xác nhận sampling. API QA xác nhận pool 11, tail 2, slot 10 và xác suất 0,5 |

Node unit 66/66 backend và 391/391 frontend, không có fail hoặc skip. Dating regression và Golden v1 chạy dưới legacy và hybrid, gồm 44 ca và 5 ràng buộc. M2 consent, M3 catalog và Golden v2 chạy thành công. Chrome 158 ở 1280 × 900 kiểm tra viewport, modal, rapid swipe, lỗi mạng, refresh, ba surface và đồng hồ máy khách nhanh 48 giờ. Unit mô phỏng blur và tab ẩn. ESLint và Vite build đạt. Vite vẫn báo chunk main 512,73 kB.

Impression dựa vào quan sát do browser báo và ràng buộc bằng token, nên độ chính xác phụ thuộc client tuân thủ đo lường. Hàng chờ trong bộ nhớ có thể mất khi đóng hoặc tải lại trang trước khi gửi lại thành công. Batch hết hạn lưu phía client, thao tác Làm mới chủ động và tab khác có thể tạo lần hiển thị mới. Legacy fallback có thể thay thứ tự do cách tạo pool M1. Chưa đo lưu lượng đa máy, điện thoại thật hoặc độ chính xác của slot exploration trên traffic thực.

## Benchmark QA

Node 22.14.0 và PostgreSQL 16.15 trong Docker Desktop trên Windows. Mỗi chế độ có 3 warmup và 24 lượt đo tuần tự, limit 10. Đo ở tầng service Discover, gồm SQL, hydrate và enqueue khi bật tracking. Query count tính cả các lệnh transaction. Throughput Discover tính từ thời gian của 24 lượt đo. Sau lượt test cuối, PostgreSQL xác nhận số tài khoản, hồ sơ, outbox, ledger và snapshot đều về 0 trước khi dừng container QA.

| Pool hợp lệ | Chỉ ranking p50/p95 ms · lượt/s | Tracking cả hai quyền tắt p50/p95 ms · lượt/s | Tracking cả hai quyền bật p50/p95 ms · lượt/s |
| ---: | ---: | ---: | ---: |
| 100 | 27,34 / 30,71 · 36,63 | 38,90 / 66,45 · 23,15 | 58,38 / 80,35 · 16,43 |
| 1.000 | 51,03 / 67,56 · 18,82 | 72,94 / 106,72 · 12,48 | 77,99 / 107,29 · 11,28 |
| 10.000 | 197,82 / 233,23 · 4,93 | 227,18 / 243,22 · 4,61 | 210,76 / 251,09 · 4,63 |

Ở cả ba pool, query count p50/p95 là 6/6 cho chỉ ranking và 11/11 cho từng chế độ tracking. Khi cả hai quyền bật, chênh p50 lần lượt là +31,04 ms, +26,96 ms và +12,94 ms. Chênh p95 lần lượt là +49,64 ms, +39,73 ms và +17,86 ms. Thứ tự chạy các chế độ cố định nên tải máy và cache có thể làm lệch so sánh giữa các lượt.

| Pool hợp lệ | p50/p95 ms mỗi lô worker | p50/p95 truy vấn mỗi lô | Hàng theo scope/s |
| ---: | ---: | ---: | ---: |
| 100 | 1.355,81 / 4.348,54 | 452 / 452 | 30,11 |
| 1.000 | 1.405,50 / 1.488,35 | 452 / 452 | 34,94 |
| 10.000 | 1.218,93 / 1.323,21 | 452 / 452 | 40,81 |

Một worker dọn 540 hàng theo scope cho mỗi pool, 11 lô với tối đa 50 hàng/lô. Cùng một logical event có thể có hai hàng. Worker xử lý từng hàng trong transaction riêng. Số truy vấn và throughput quan sát là giới hạn cần theo dõi khi pilot. Các số trên đại diện cho synthetic Discover tuần tự cùng máy, chưa gồm HTTP, dao động mạng, traffic đồng thời hoặc benchmark riêng phần tăng thêm của swipe.

## Tệp M5

| Nhóm | Tạo mới | Chỉnh sửa |
| --- | --- | --- |
| Schema và runtime | `contracts/matching/v2/{events,outcomes.reserved}.json`, `server/database/migrations/20260021_matching_behavioral_events.js`, `server/modules/ai_data/services/{behavioralEventValidation,behavioralEvents.service,matchingEventWorker.service}.js` | `server/modules/ai_data/services/matchingDeletion.service.js` |
| Dating API | `server/modules/dating/helpers/presentationToken.js`, `server/modules/dating/services/behavioralTracking.service.js` | `server/modules/dating/controllers/{match,swipe}.controller.js`, `server/modules/dating/routes/dating.routes.js`, `server/modules/dating/services/{match,swipe}.service.js` |
| React | `client/src/features/dating/{datingObservations,useCardObservation}.js` | `client/src/features/dating/{DatingPage,DatingProfileCard}.jsx`, `client/src/features/dating/{datingService,datingMatchReasons}.js` |
| Runtime và QA | `server/scripts/matchingEventWorker.cjs`, `server/tests/{matchingBehavioralEvents,matchingPresentation}.test.cjs`, `server/tests/fixtures/{matchingWorkerQA,runMatchingApiQA}.cjs`, `client/scripts/{matchingBehavioralIntegration,matchingTrackingBrowser}.cjs`, `client/tests/datingObservations.test.js` | `server/scripts/matchingDebug.cjs`, `server/package.json`, `client/scripts/datingIntegration.cjs` |
| Tài liệu | Báo cáo này | `PROJECT_STATUS.md` |
