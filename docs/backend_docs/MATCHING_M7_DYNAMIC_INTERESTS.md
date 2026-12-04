# Gần AI Matching M7 — Dynamic User Interest Profile

## Kiểm kê dữ liệu M0–M6

| Dữ liệu | Vai trò trong M7 |
| --- | --- |
| Ledger M5 và snapshot | Cho biết presentation, surface, consent epoch và điểm thành phần M4. Snapshot chỉ có số tag chung, trạng thái thiếu khai báo và các feature tối thiểu của M4. Không có danh sách tag của ứng viên tại thời điểm xuất hiện. |
| Swipe hiện có | Ghi quyết định, thời gian và người tham gia. Dùng như khóa gốc và transaction nguồn cho evidence mới có token phù hợp. |
| Social evidence M6 | Tái sử dụng `withSocialEvidence` để chỉ đọc thao tác công khai còn hiệu lực của viewer. |
| Matching outcomes M6 | Giữ cho mục đích đánh giá với hai grant. Không cấp đầu vào cho cá nhân hóa M7. |
| Consent M2 và taxonomy M3 | Kiểm tra theo đúng scope và epoch. Tag được lọc bằng catalog M3. |
| Eligibility, ranking M4 và exploration | Dùng logic hiện hành cho giới hạn cứng, reverse rejection, hai chiều, điểm khai báo và sampling. |

Token presentation M7 mang snapshot tag đã khai của thẻ trả về khi cả hai có scope Dating. Đây là dữ liệu nội bộ mã hóa với kích thước token cố định trong cùng phiên bản. `RIGHT` và `SUPER` hợp lệ, có attribution và epoch đúng mới lưu evidence. Tag gắn với thẻ đã trình bày, nên sửa hồ sơ sau đó không làm đổi bằng chứng. Evidence được ghi trong transaction của quyết định swipe, với `swipe_id` làm khóa. Token M5 vẫn có thể phục vụ attribution M5. Lịch sử thiếu tag tại thời điểm phát sinh không được backfill. M5 snapshots tiếp tục chỉ giữ các trường tối thiểu cho ranking M4.

## Schema và cách cập nhật

Migration `20260024_matching_interest_profiles.js` thêm `ai_data.matching_dating_interest_evidence` và `ai_data.matching_interest_controls`. Evidence Dating có khóa swipe, actor và subject, tag IDs, taxonomy, hai epoch, thời điểm xảy ra, khả dụng và hết hạn. Control dùng khóa user, nhóm nguồn và chủ đề, với trạng thái cùng mốc chặn bằng chứng cũ. Migration cũng thêm policy `matching-v3` vào attribution M6.

Có ba nhóm dữ liệu độc lập. `declared_interests` đọc trực tiếp từ hồ sơ Dating và giữ nguyên theo thời gian. `learned_social_interests` lấy evidence M6 từ bài tự đăng và lưu bài công khai. `learned_dating_preferences` lấy evidence từ swipe có snapshot tag. Mỗi topic theo nguồn có điểm, số evidence, số nguồn độc lập, confidence, mốc quan sát đầu/cuối, thời điểm tính, epoch, taxonomy, scoring version và hạn gần nhất của bằng chứng.

Projection tính khi đọc cho đúng một viewer. Cách này tự cập nhật sau khi worker hoàn tất social evidence, swipe commit, bỏ lưu, thay đổi hashtag/quyền xem, điều chỉnh chủ đề, revoke hoặc hết hạn. Mỗi lần đọc áp time decay theo thời điểm hiện tại. Không lưu điểm đã tính và không quét toàn bảng users. Lựa chọn này tránh việc xóa nguồn phải đồng bộ với bản sao điểm. Nếu dữ liệu lớn hơn đáng kể, projection tăng dần theo revision kết hợp queue cập nhật có thể giảm số lần đọc. Khi đó phải vô hiệu theo nguồn và epoch, lên lịch riêng cho điểm decay và giữ read gate theo consent.

Hồ sơ có tính quyết định với cùng input, chính sách và thời điểm đọc. Retention tiếp tục theo cấu hình M5–M6. Revoke Dating gỡ evidence khi người đó là actor hoặc subject. Revoke Social gỡ nguồn và projection social của chính người đó. Control do người dùng đặt được giữ qua đổi quyền. Suppress loại topic khỏi projection và đặt mốc chặn. Bật lại chỉ cho phép bằng chứng mới sau mốc bật lại, nên bằng chứng đã bị bỏ qua không quay trở lại.

## Công thức

```text
time_decay = 2^(-age_days / half_life_days)
evidence_mass = weight × topic_allocation × time_decay
interest_score = weighted_signal_sum / (smoothing_constant + total_evidence_mass)
confidence = independent_source_count / (independent_source_count + 2)
```

Các signal được phép đều dương, nên tử số bằng tổng evidence mass của topic. Một lượt lưu có trọng số 2, bài tự đăng 1, swipe tích cực có tối đa 1 cho cả hồ sơ chia đều giữa tag hợp lệ. Half-life 30 ngày, smoothing 3. Config nằm ở `server/config/matchingInterestScoring.js`. Policy `interest-v1` mặc định giới hạn 3 nguồn mỗi loại mỗi ngày UTC. Một bài chỉ tính một lần kể cả vừa tự đăng và lưu. Khi trùng bài, chọn nguồn trọng số cao trước. Một ứng viên chỉ tính một lần. `LEFT` không sinh evidence.

Hai lượt lưu độc lập cùng chủ đề ở thời điểm mới có mass 4, score 4/7 ≈ 0,571 và confidence 2/4 = 0,5. Sau 30 ngày, mass còn 2 và score 2/5 = 0,4. Confidence vẫn là 0,5 vì số nguồn độc lập còn nguyên. Mỗi tag trong một lượt thích ứng viên có hai tag chỉ nhận mass 0,5 và score 0,143. Một nguồn như vậy chưa đủ để ảnh hưởng ranking. Mặc định cần ít nhất hai nguồn độc lập. Confidence mô tả mức hỗ trợ, smoothing chỉ áp một lần. Chọn giảm ưu tiên nhân điểm hiệu dụng với 0,5.

## Ranking và giải thích

Đặt `MATCHING_DISCOVERY_POLICY=behavioral` để bật `matching-v3`. Mặc định dùng `matching-v2` làm baseline đối chứng. M7 giữ điểm hai chiều M4 rồi cộng bonus một chiều từ sở thích của chính viewer đối chiếu với tag công khai trong hồ sơ Dating của ứng viên. Dữ liệu học được của ứng viên không tham gia phép tính. Chỉ tính topic đủ independent evidence.

```text
base = 0.5 × min(A→B, B→A) + 0.5 × mean(A→B, B→A)
social_affinity = max(effective_score_social của các tag khớp)
dating_affinity = max(effective_score_dating của các tag khớp)
bonus = min(0.75, 0.30 × social_affinity + 0.45 × dating_affinity)
rank_score = base + bonus
```

Hai ứng viên cùng nhóm reverse fit và cùng điểm M4 là 3. Với viewer có hai lượt lưu ảnh mới, ứng viên khai `photography` nhận 0,30 × 0,571 ≈ 0,171 và đạt 3,171. Ứng viên không có tag khớp giữ 3. Nếu viewer giảm ưu tiên topic, bonus còn khoảng 0,086. Hai viewer có cùng hồ sơ khai báo và evidence khác nhau có thể nhận thứ tự khác nhau. Hard constraints và nhóm reciprocal vẫn đứng trước điểm. Giới hạn 0,75 thấp hơn một điểm sở thích khai báo chung trong M4. M4 exploration vẫn dành slot cho phần đuôi và hồ sơ mới/thiếu dữ liệu còn cơ hội vào slate. Nếu behavioral reader lỗi, quyền hoặc nguồn đổi trước lúc phục vụ slate, hay không có evidence đạt ngưỡng, ranking trở về M4 với batch hiện hành khi có.

Lý do v3 chỉ mang code `LEARNED_INTEREST_MATCH` và topic đã khai hiện hành của ứng viên. Lý do dùng khi bonus giúp ứng viên được đẩy lên so với baseline, có trong thẻ trả về và qua điều kiện consent. Payload không có điểm, xác suất, lịch sử swipe, bài lưu hay quyền của đối phương. Hợp đồng ở `contracts/matching/v3/reasons.json`. Đổi quyền hoặc điều chỉnh chủ đề trên cùng trình duyệt làm ẩn lý do cũ trong lúc tải lại. Trang đang hiển thị lý do cũng kiểm tra lại khi chuyển thẻ, vào lại tab và theo chu kỳ hiện có. Thay đổi nguồn từ thiết bị khác chỉ phản ánh sau lần đọc lại.

## API và giao diện

Mở **Cài đặt → Quyền riêng tư → Sở thích gợi ý** tại `/settings?tab=privacy#matching-interests`. Panel hiển thị sở thích đã khai, nhóm Bảng tin và Hẹn hò cùng các hành động giảm, xóa và bật lại theo từng nguồn. Quyền dữ liệu được quản lý từ phần AI Matching trên cùng trang. Điểm nội bộ không hiển thị trên hồ sơ công khai.

```http
GET /api/v1/settings/ai-consent/interests

PUT /api/v1/settings/ai-consent/interests
Content-Type: application/json

{"source":"social","topic_id":"photography","state":"reduced"}
```

Cả hai cần phiên đăng nhập và trả hồ sơ của chính viewer. Response dùng envelope hiện có `{ success, message, data }` với `data` theo `contracts/matching/v3/interest-profile.json`. `state` nhận `normal`, `reduced`, `suppressed`. GET dùng private no-store. Tách danh sách `controls` để có thể bật lại topic đã ẩn.

## QA và Debug CLI

Golden v3 ở `fixtures/matching/golden/personalization-v3.json` mô tả hai viewer có cùng sở thích khai báo và lịch sử Social đối lập, cùng các quyết định Dating có chỉnh tag sau serve. Unit bổ sung decay, smoothing, caps, unique, threshold, kiểm soát topic và ranking.

Các lệnh tại `server/`. Chi tiết hồ sơ và thứ tự ranking chỉ dùng fixture trên PostgreSQL QA cô lập. Aggregate không trả dữ liệu từng user.

```powershell
npm.cmd run matching:debug -- interests
npm.cmd run matching:debug -- inspect-interests <fixtureUserId> --seed=golden
npm.cmd run matching:debug -- benchmark-interests --sizes=100,1000,10000 --runs=24 --warmup=3
npm.cmd run test:matching:qa -- all
```

`interests` báo nguồn, số evidence, số nguồn độc lập, freshness, độ trễ availability, chủ đề đã điều chỉnh, backlog, consent rejection và retention. `inspect-interests` hiện projected profile, từng thành phần bonus và thứ tự trước/sau. Projection không có queue riêng. Benchmark đo riêng latency tính hồ sơ và throughput của worker Social.

## Kết quả kiểm thử

| Nhóm | Nội dung xác minh |
| --- | --- |
| Scoring và dữ liệu | Evidence đơn lẻ dưới ngưỡng, nhiều nguồn tăng score, trùng và cap theo ngày/nguồn, decay 30 ngày, declared giữ nguyên, nguồn Social và Dating độc lập, LEFT bị loại, snapshot tag giữ nguyên sau khi ứng viên sửa |
| Quyền và hoàn tác | Unsave gỡ evidence ngay khi đọc, suppress chặn topic, bật lại không phục hồi bằng chứng cũ, revoke/regrant xóa evidence và khóa epoch cũ. PostgreSQL xác nhận revoke đợi reader, claim Social cũ không phục hồi dữ liệu. Retention dọn Dating và Social |
| Golden v3 | Hai viewer có history khác nhau ưu tiên hai topic khác nhau. Cả hai dùng cùng baseline đã khai. Consent tắt về v2. Exploration còn hoạt động. Reason có mặt đúng lúc được đẩy thứ hạng và biến mất khi suppress. Lỗi behavioral reader trả ranking v2 cùng seed |
| Hồi quy M0–M6 | Golden cũ, Dating legacy/hybrid, M5 impression và worker, M6 outcomes và social, crash, lease, lỗi enqueue và lock timeout đều đạt |
| Chrome 158 | 1280 px và 390 px cho panel M7 với API fixture. Kiểm tra bàn phím, giảm/xóa/bật lại, revoke, revalidate reason qua tab, lỗi lưu và tải lại. Browser M5 đạt lại. API M7 chạy Express + PostgreSQL thật trong suite riêng |

Unit 78/78 backend, 394/394 frontend, không fail hoặc skip. ESLint, Vite build và diff check đạt. Vite cảnh báo main bundle 513,32 kB. Migration 24 được xác minh trên baseline M0–M6 của PostgreSQL QA. Tài khoản, bài đăng, ledger, outbox, social sources, Dating evidence và topic controls đều về 0 trước khi dừng container QA.

## Benchmark QA

Node 22.14.0 và PostgreSQL 16.15 trong Docker Desktop trên Windows. Mỗi pool có 3 lượt warmup và 24 lượt đo tuần tự, limit 10. Thứ tự v2/v3 đổi qua từng lượt. Fixture có 24 bài và 24 lượt lưu, tương đương 48 revision Social và 24 evidence Social cho viewer trước áp cap. Service benchmark bao gồm phát token và ghi nhận slate. Inspect chỉ đo ranking và hydrate, không phát token. Thời gian chưa gồm HTTP.

| Pool hợp lệ | Serve v2 p50/p95 ms | Serve v3 p50/p95 ms | Inspect v2 p50/p95 ms | Inspect v3 p50/p95 ms | Profile p50/p95 ms |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 26,57 / 36,41 | 54,81 / 71,69 | 16,38 / 22,64 | 34,97 / 40,54 | 17,96 / 26,67 |
| 1.000 | 28,77 / 43,35 | 61,63 / 84,82 | 19,96 / 24,23 | 37,72 / 48,35 | 17,39 / 32,06 |
| 10.000 | 82,75 / 192,36 | 132,28 / 169,46 | 69,72 / 98,92 | 97,90 / 138,32 | 19,09 / 26,06 |

Serve v2/v3 dùng 11/26 câu SQL, tính cả transaction. Chênh p50 là khoảng 28–50 ms. Inspect dùng 6/14 và profile dùng 9 câu SQL. P95 của v2 dao động ở pool 10.000, vì vậy lượt đo này chưa đủ để kết luận v3 cải thiện tail latency.

Worker Social dùng 133 câu SQL trên lô 12, tính cả transaction. Qua ba lượt, p50 theo lô là 165–196 ms, p95 là 205–254 ms và throughput là 56–66 hàng/s. Projection hồ sơ được tính khi đọc, nên không có throughput của một worker projection riêng. PostgreSQL xác nhận revoke chờ khóa của profile đang được đọc. Benchmark chạy tuần tự nên chưa đo mức chờ khóa hoặc throughput khi nhiều request và worker cùng tải.

## Giới hạn

Nguồn evidence và revalidation của slate đều đồng bộ với transaction tại thời điểm đọc/phục vụ. Thẻ đã hiển thị phụ thuộc lần làm mới tiếp theo khi nguồn đổi từ thiết bị khác. Read-through chịu chi phí đọc lại dữ liệu cho từng viewer và xác minh revision lần hai khi phát hành slate v3. Evidence Dating bắt đầu từ token mới, có thời hạn và vẫn cần đúng hai consent ở lần swipe. Ảnh hưởng trên traffic thực, dưới tải đa phiên và mức độ hữu ích của personalization cần được đo ở mốc đánh giá.

## Tệp triển khai

| Nhóm | Tệp |
| --- | --- |
| Schema và hợp đồng | `server/database/migrations/20260024_matching_interest_profiles.js`, `contracts/matching/v3/{interest-profile,reasons}.json`, cập nhật `contracts/matching/v2/events.json` và `contracts/matching/v3/outcomes.json` |
| Profile và consent | `server/config/matchingInterestScoring.js`, `ai_data/services/matchingInterest{Profile.service,Scoring}.js`, cập nhật `matchingSocialEvidence.service.js`, `matchingDeletion.service.js`, `behavioralEventValidation.js` cùng controller/route `aiConsent` |
| Discover | `server/config/matchingRankingPolicy.js`, `dating/helpers/{behavioralRanking,datingCatalog,matchingRanker,presentationToken}.js`, `dating/services/{behavioralTracking,match}.service.js` |
| React | `client/src/features/settings/{MatchingInterestsPanel.jsx,matchingInterestsService.js,matchingInterestChanges.js}`, cập nhật `SettingsPage.jsx`, `MatchingPrivacyPanel.jsx`, `settings.css`, `dating/{DatingPage.jsx,datingMatchReasons.js,datingService.js}`, `feed/postService.js` và `saved/savedService.js` |
| QA và vận hành | Golden `personalization-v3.json`, các fixture `matchingInterestsIntegration.cjs`, `matchingInterestsBrowser.cjs`, `server/tests/{matchingInterestScoring,matchingBehavioralRanking}.test.cjs`, cập nhật `matchingPresentation.test.cjs`, `matchingInterests.test.js`, `datingMatchReasons.test.js`, runner `runMatchingApiQA.cjs`, `datingIntegration.cjs`, `server/package.json`, `matchingDebug.cjs` và `matchingInterestBenchmark.cjs` |

## Dữ liệu sẵn sàng cho M8

M8 có thể đọc event M5–M6 theo purpose đánh giá, source timestamps, propensity của exploration, consent epoch và nhãn outcome đủ thời gian quan sát. Policy version trên slate và outcome giúp phân tầng v2/v3. Scoring version và dữ liệu M7 dùng để giải thích quyết định vận hành trong scope cá nhân hóa. Learned topic và bonus riêng tư không sao chép vào ledger đánh giá. Muốn phân tích sâu hơn cần thiết kế quyền, lineage và giới hạn giữ dữ liệu của M8.
