# Gần AI Matching M6 — Matching Outcomes & Social Signals

## Kiến trúc và hợp đồng

PostgreSQL và Sequelize xử lý hai luồng. Outcome cặp đi qua outbox và ledger M5 với schema v3. Social evidence có hàng đợi theo phiên bản nguồn và bảng projection riêng. Cả hai được enqueue trong giao dịch nghiệp vụ. Worker chỉ thấy giao dịch đã commit.

| Event v3 | Nguồn nghiệp vụ | Khóa nghiệp vụ và revision |
| --- | --- | --- |
| `match_created` | Tạo DatingMatch sau lượt thích tương hỗ, khi đã xác định DIRECT | ID match, revision 1 |
| `human_message_sent` | Tạo text hoặc media đủ điều kiện trong DIRECT có liên kết với match | ID message, revision 1 |
| `human_message_recalled` | Thu hồi thành công tin nhắn đã được ghi nhận | ID message, revision 2 |
| `unmatched` | Chuyển tương hợp từ active sang inactive | ID match, revision 1 |
| `blocked` | Tạo block cho cặp có attribution match hoặc lần giới thiệu hợp lệ gần đây | ID block, revision 1 |

`contracts/matching/v3/outcomes.json` là hợp đồng triển khai. Hợp đồng dự trữ của M5 mô tả phiên bản thiết kế trước đó. V3 dùng metadata nội bộ để nối với nguyên bản và chỉ chấp nhận scope `evaluation_training`. Mỗi dòng có thời điểm xảy ra, tiếp nhận, khả dụng và hết hạn. `occurrence_id` nhận diện cùng thao tác nghiệp vụ. `event_id` còn gắn với epoch cấp quyền của hai người. Event v2 và định dạng phản hồi API hiện có tiếp tục dùng phiên bản cũ.

| Migration | Thay đổi |
| --- | --- |
| `20260022_matching_outcomes.js` | Mở ràng buộc event ledger/outbox theo phiên bản và purpose. Thêm `ai_data.matching_conversation_attributions` cùng chỉ mục theo cặp, thời gian và match |
| `20260023_matching_social_evidence.js` | Thêm `matching_social_sources`, `matching_social_evidence`, view `matching_social_evidence_records` và bộ đếm tổng hợp `matching_social_metrics` |

## Tương hợp và hội thoại

Link lưu `match_id`, `pair_id`, `conversation_id`, `matched_at`, `conversation_origin` và consent epoch hai bên. Cờ `new` hoặc `reused` lấy từ kết quả tìm/tạo DIRECT trong cùng transaction. Nếu có lần giới thiệu M5 đã commit, đúng epoch và còn hạn, link giữ cả presentation ID, nguồn, phiên bản policy và thời điểm giới thiệu. Worker có thể chưa xử lý event M5 khi match được tạo. Query đọc cả ledger lẫn outbox đã commit để giữ attribution trong tình huống đó.

Cửa sổ từ lần giới thiệu đến match là 168 giờ. Nguồn có thể là impression, mở chi tiết hoặc swipe tích cực có token attribution, theo một trong hai chiều của cặp. Dùng lần hợp lệ sớm nhất trong cửa sổ. Match thiếu bằng chứng có trạng thái `unattributed`. Không backfill link M6 từ DIRECT cũ vì nguồn gốc và quyền tại thời điểm phát sinh thường không thể xác minh.

Trò chuyện hai chiều yêu cầu mỗi người có ít nhất một tin người dùng gửi trong 168 giờ từ `matched_at`. Mốc bắt đầu là thời điểm muộn hơn giữa tin hợp lệ đầu tiên của mỗi bên. Pipeline chỉ nhận ID người gửi, ID tin, loại, thời điểm và metadata thu hồi. Tin trước match và tin SYSTEM bị loại. Text và media đi qua các hook gửi hiện có. Edit không phát event. Khi recall loại mất tin hợp lệ duy nhất của một bên, kết quả được tính lại. Recall đã commit trong outbox đủ để ngừng tính tin đó, kể cả khi worker chưa materialize revision.

Reader `withMatchOutcome` kiểm tra grant và epoch hiện tại trong transaction rồi tính kết quả từ các event còn hạn. Cửa sổ chưa kết thúc hoặc có event liên quan đang chờ thì thiếu trò chuyện vẫn là `immature`. Kết quả âm chỉ xuất hiện khi hết cửa sổ và không còn event liên quan đã tiếp nhận đang chờ. M6 đo trạng thái trong hệ thống, chưa xuất nhãn huấn luyện.

## Tín hiệu sở thích xã hội

Hai nguồn là `public_hashtag` trong bài người dùng tự đăng và `saved_public_post` khi người đó chủ động lưu bài công khai. Worker đọc metadata hashtag đã được hệ thống bài viết gắn. Mỗi thao tác nguồn chỉ giữ một chủ đề chính theo thứ tự cố định của allowlist, kể cả khi bài có nhiều hashtag.

| Nhóm | Topic ID M3 và ví dụ hashtag |
| --- | --- |
| Du lịch và ảnh | `travel` với `#dulich`, `photography` với `#nhiepanh` |
| Thể thao | `football` với `#bongda`, `running` với `#chaybo`, `badminton` với `#caulong` |
| Nhạc, bếp và sách | `music` với `#amnhac`, `cooking` với `#nauan`, `reading` với `#docsach` |
| Công nghệ và ngoài trời | `technology` với `#congnghe`, `camping` với `#camtrai`, `trekking` với `#hiking`, `nature` với `#outdoors` |

View evidence trả `evidence_id`, `user_id`, `source_type`, `source_key`, `topic_id`, `taxonomy_version`, `source_revision`, `occurred_at`, `available_at`, `expires_at`, `consent_epoch` và `evidence_status`. Source key trỏ tới bài gốc. Không sao chép nội dung hoặc danh tính tác giả vào evidence của người lưu. Một hàng hiện hành cho mỗi bộ user, loại nguồn và bài. M7 có thể nhóm theo nguồn và áp dụng decay dựa trên `occurred_at`.

## Hoàn tác, consent và retention

Unsave, xóa bài, bỏ chủ đề khỏi hashtag hoặc đổi khỏi PUBLIC xóa revision nguồn và evidence trong cùng giao dịch. Cập nhật bài có thể tạo evidence tự đăng cho chủ đề công khai vừa thêm. Evidence của người lưu bị rút nếu chủ đề gốc mất. Hành động lưu mới mới có thể tạo bằng chứng cho chủ đề mới. Các thao tác thu hồi chỉ làm mất evidence. Bộ đếm aggregate giữ số revision được rút.

Mỗi revision nguồn có ID tăng dần và lease riêng. Worker kiểm tra quyền, epoch, tình trạng bài công khai, hashtag, thao tác lưu và khả năng truy cập theo nguồn trước khi materialize. Reader `withSocialEvidence` kiểm tra lại trong transaction. Grant áp dụng theo thời điểm phát sinh. Không backfill các bài đã đăng hoặc lượt lưu trước opt-in.

Revoke `evaluation_training` xóa link và dữ liệu cặp của người đó ở cả vai trò actor lẫn subject. Revoke `social_personalization` xóa nguồn và projection của chính người cấp quyền. Worker dùng thứ tự khóa tương thích với nghiệp vụ và revoke. Replay epoch cũ bị loại sau regrant. Thời hạn kế thừa M5. Source social chuyển thành metadata của evidence sau xử lý và dùng cùng hạn bằng chứng tối đa 90 ngày. Link dùng hạn hành vi gốc tính từ match. Outbox cặp đã xử lý mặc định giữ 72 giờ, ledger tính hạn từ từng lần phát sinh. Cleanup thực hiện bằng worker hoặc lệnh retention. Dataset và model chưa tồn tại trong M6.

## Vận hành và kiểm tra

Worker dùng lease, `SKIP LOCKED`, khóa chống ghi đè của lượt claim cũ và backoff. Khi worker ngừng, transaction nghiệp vụ đã commit vẫn giữ dữ liệu trong outbox cho lần chạy sau. Khi chính enqueue hoặc lock timeout lỗi trong transaction có bật thu thập, giao dịch đó rollback. Việc trả thành công sau khi enqueue lỗi sẽ làm mất bảo đảm dữ liệu đồng bộ.

Nếu cần thiết kế chế độ tạm dừng sau M6, dùng cờ vận hành quyết định trước khi bắt đầu transaction và tiếp tục duy trì revoke, invalidation, retention. Ghi thời gian tạm dừng để các cửa sổ thiếu dữ liệu giữ trạng thái chưa gán nhãn. Kiểm tra schema và worker trước khi mở lại. M6 chưa bật cờ này.

Các lệnh dưới đây chạy tại `server/`. Debug CLI chỉ chạy trong development/test với DB loopback. Fixture đòi PostgreSQL test cô lập `gan_matching_m01_test` cùng cổng API QA riêng. Tắt daemon riêng khi chạy fixture worker hoặc benchmark.

```powershell
npm.cmd run matching:debug -- outcomes
npm.cmd run matching:debug -- events
npm.cmd run matching:worker -- --health
npm.cmd run matching:retention
npm.cmd run test:matching:unit
npm.cmd run test:matching:qa -- all
npm.cmd run test:matching:worker:qa
npm.cmd run test:matching:social:qa
npm.cmd run matching:debug -- benchmark-outcomes
node tests/fixtures/matchingSocialQA.cjs benchmark
```

`outcomes` báo tổng hai chiều, new/reused, positive/negative/immature/unattributed, social evidence theo nguồn, thu hồi và hết hạn, worker backlog và lỗi. `events` tách logical occurrence và số hàng lưu theo scope. Debug chỉ trả số tổng hợp cho M6.

## Benchmark trên PostgreSQL QA

Node 22.14.0, PostgreSQL 16.15 trong Docker Desktop trên Windows. Mỗi chế độ outcome dùng 250 event `unmatched` tổng hợp với một scope. Enqueue năm lô 50 khi worker tắt, rồi xử lý lô 25. Số truy vấn gồm cả lệnh transaction. Độ trễ end to end tính từ tiếp nhận đến khi ledger khả dụng, gồm thời gian chờ trong backlog.

| Chế độ | Worker, hàng/s | SQL/lô p50/p95 | Lô worker p50/p95 ms | End to end p50/p95 ms | Câu SQL khóa participant p50/p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Một worker, nhiều cặp | 44,13 | 202/202 | 550,81/615,26 | 2.876,11/5.378,63 | 1,92/3,55 |
| Hai worker, nhiều cặp | 93,05 | 202/202 | 494,42/659,98 | 1.538,71/2.586,27 | 1,83/2,86 |
| Hai worker, một cặp | 62,50 | 202/202 | 796,67/817,25 | 2.115,30/3.787,98 | 11,72/16,32 |

Backlog tăng 0 → 250 khi tạm dừng worker và về 0 khi dọn xong. Burst enqueue đạt 1.607–1.930 hàng/s, 5 SQL mỗi lô 50. Mỗi lô không có retry tự phát. Ca kiểm thử riêng gây lỗi ghi ledger có đúng 1/4 hàng phải retry, sau đó hàng đó được ghi một lần. Thời lượng câu SQL khóa gồm thời gian chạy lẫn chờ lock. So với lô 50 có snapshot của M5, outcome v3 không ghi snapshot. So sánh hữu ích nhất nằm ở chi phí mỗi hàng và mức chênh khi hai worker cùng tranh khóa của một cặp.

Benchmark social tạo 24 bài công khai và 24 lượt lưu qua service. 816 câu SQL cho chuỗi nghiệp vụ và enqueue, đạt 22,89 thao tác/s. Backlog tăng 0 → 48 rồi về 0. Worker dọn 33,61 hàng/s, 133 SQL/lô 12, bốn lô mất 320–382 ms mỗi lô. Độ trễ từ hành vi đến availability p50/p95 là 1.685,67/2.000,67 ms và retry 0/48. Fixture concurrency riêng quan sát PostgreSQL thực sự chờ khóa khi xóa bài đồng thời với worker và xác nhận SQLSTATE `55P03` trong ca lock timeout.

Các phép đo chạy trên một máy với dữ liệu tổng hợp. Throughput enqueue theo lô thể hiện tốc độ ghi nguồn tổng hợp. Chưa đo latency HTTP dưới tải kéo dài, tốc độ ghi nghiệp vụ thật khi nhiều cặp cùng thao tác, hoặc phân bố dữ liệu production.

## Kết quả kiểm thử

| Ca nghiệm thu | Bằng chứng |
| --- | --- |
| 1–2. Một match khi thích hai chiều và swipe retry | Express + PostgreSQL với hai request đồng thời. Một outbox row, một match ID, một logical outcome |
| 3–7. SYSTEM, một phía, hai phía, tin trước match và DIRECT cũ | Fixture gửi tin trước và sau match, xác nhận mốc hai chiều, kiểm tra chat mới và reused |
| 8–10. Text/media, recall và maturity | Upload ảnh thật và gửi text, retry và edit, thu hồi tin trước/sau match, kiểm tra trước và sau khi worker xử lý recall. Giả lập thời điểm hết cửa sổ để kiểm chứng negative |
| 11–14. Hashtag, lưu bài, hoàn tác, duplicate và out of order | Express + PostgreSQL, kiểm tra bài PUBLIC/FRIENDS/PRIVATE, đổi hashtag/quyền xem và xóa. Fixture worker chạy claim cũ sau revision mới và chạy hai worker |
| 15–16. Revoke, regrant và retention | Xóa theo actor và subject, thử lấy lại evidence bằng epoch cũ. Cleanup theo thời điểm QA ở cả link tương hợp và social source |
| 17–18. Worker tắt và consent tắt | Commit rồi mới khởi động worker, mô phỏng crash sau SQL insert và trước COMMIT, lỗi enqueue DB và retry. Đăng bài, lưu bài và tương hợp cơ bản vẫn chạy khi thiếu quyền |

Unit 70/70 backend và 391/391 client đạt. Golden M0–M4, Dating regression dưới cả legacy và hybrid, API behavior M5 và kiểm thử worker M5 đạt. Chrome 158 chạy hồi quy giao diện Discover và Lượt thích với API fixture. Lượt chạy đồng thời với API QA gặp timeout ở cả hai bộ, lượt chạy riêng đã đạt. ESLint, Vite build và diff check đạt. Vite vẫn báo main bundle 512,73 kB. Lượt API M6 chạy qua HTTP thật đến PostgreSQL cô lập với tài khoản tổng hợp. Đã kiểm tra Debug CLI và lệnh health cho cả hai hàng đợi. Tài khoản, bài đăng và các bảng AI kiểm tra đều về 0 trước khi dừng container QA.

## Tệp M6

| Nhóm | Tạo mới | Chỉnh sửa |
| --- | --- | --- |
| Contract và migration | `contracts/matching/v3/outcomes.json`, `20260022_matching_outcomes.js`, `20260023_matching_social_evidence.js` | |
| AI data | `matchingOutcome.service.js`, `matchingSocialEvidence.service.js`, `matchingSocialTopics.js` | `behavioralEventValidation.js`, `behavioralEvents.service.js`, `matchingEventWorker.service.js`, `matchingDeletion.service.js` |
| Luồng nghiệp vụ | | `dating/services/{match,swipe}.service.js`, `conversation/services/{textMessage,mediaMessage,messageRecall}.service.js`, `friend/services/friend.service.js`, `content/services/post.service.js` |
| Worker và Debug CLI | `server/scripts/matchingOutcomeBenchmark.cjs` | `server/scripts/{matchingEventWorker,matchingDebug}.cjs`, `server/package.json` |
| QA | `client/scripts/matchingOutcomesIntegration.cjs`, `server/tests/{matchingOutcome,matchingSocialTopics}.test.cjs`, `server/tests/fixtures/{matchingSocialQA,matchingQAOutboxFaults}.cjs` | `client/scripts/datingIntegration.cjs`, `server/tests/matchingBehavioralEvents.test.cjs`, `server/tests/fixtures/runMatchingApiQA.cjs` |
| Tài liệu | Báo cáo này | `PROJECT_STATUS.md` |

## Dữ liệu sẵn sàng cho M7 và giới hạn

M7 có thể gọi `withSocialEvidence(userId, callback)` để lấy nguồn đã xác thực cùng topic, thời gian, revision và epoch. Tập kết quả M6 có thể đọc bằng `withMatchOutcome` trong scope đánh giá. Cần xác định trọng số, giới hạn số nguồn và công thức decay ở mốc M7. M6 chưa đưa evidence vào ranking.

Các link chỉ có từ lúc M6 hoạt động. Độ phủ attribution phụ thuộc lượt hiển thị hợp lệ được ghi ở M5 và consent của cả cặp. Sau expiry hoặc revoke, reader trả dữ liệu còn hiệu lực theo thời điểm đọc. Hiện chưa có snapshot báo cáo lịch sử hoặc export dataset. Aggregate Debug đọc các hàng còn giữ theo retention. Worker dùng một transaction mỗi lượt claim được xử lý. Producer có consent vẫn phụ thuộc vào DB tracking để giữ nguyên tính nguyên tử. Cần theo dõi contention và tốc độ dọn backlog khi lên môi trường nhiều tiến trình.
