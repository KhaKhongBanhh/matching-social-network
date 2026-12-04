# Gần AI Matching M8 — Dataset & Evaluation Pipeline

## Kiến trúc và audit

Golden dùng fixtures đã commit và kỳ vọng viết từ nghiệp vụ. Synthetic dùng seed để sinh lịch sử, không đi qua registry real. Exporter real đọc PostgreSQL, kiểm tra quyền và thời điểm, giảm dữ liệu thành event nội bộ, rồi gọi pipeline Python qua stdin. PostgreSQL lưu manifest, payload versioned, hạn dùng và lineage participant. Python chuẩn hóa example, tách tập, kiểm tra chất lượng và chạy đánh giá offline.

| Kho hoặc chính sách | Khả năng dùng và giới hạn |
| --- | --- |
| Ledger M5 và snapshot | Source chính. Có clock, surface, position, policy thực tế và một phần propensity. Snapshot phục vụ lúc ranking có reverse fit, goal compatibility, shared count, cờ thiếu tag hoặc bạn chung tuỳ policy. |
| Swipe nghiệp vụ | Ledger có quyết định đã commit và attribution. Không mượn bảng giao dịch hiện tại để gán lịch sử chưa quan sát. |
| Dating interest và Social evidence M6–M7 | Dùng cho cá nhân hóa theo scope riêng. M8 không nối vào bộ dữ liệu đánh giá chung. |
| Outcomes M6 | Match có nguồn đã xác minh khi có thể, liên kết chat mới hoặc tái sử dụng, gửi/thu hồi chỉ có metadata. Không truy vấn bảng nội dung tin nhắn. |
| Consent | Chỉ dùng evaluation_training, hai phía đều active, grant/epoch còn hiệu lực tại export và khi truy cập. Scope cá nhân hóa không chuyển đổi qua scope đánh giá. |
| Policy v1/v2/v3 | V1 replay một phần khi có bạn chung, v2 tái hiện declared score tại slate quan sát, v3 không có learned affinity tại t0. Không thể replay chính xác slate đầy đủ hoặc tie seed từ toàn bộ pool lịch sử. |
| AiDataset, AiTrainingRun và AiModelVersion | Dùng lại AiDataset làm registry gốc. Migration 25 bổ sung enrollment, registry và participant lineage. Hai bảng training/model hiện hữu không được kích hoạt ở M8. |
| Nghiên cứu Speed Dating | Pipeline mới ở `ml/gan_matching/`, độc lập với code nghiên cứu và CSV hiện có. |

Để đánh giá v3 sau này cần đặc tả dữ liệu kỹ hơn về ích lợi được phép dùng lại, policy version, độ đầy đủ của slate, provenance của từng điểm và khoảng liên tục của tracking. Chỉ thêm đặc trưng hành vi nếu có quyền phù hợp và feature tồn tại đúng thời điểm. Age hiện chỉ có bằng chứng đã qua age gate đối với Discover. Không trích tuổi thô hoặc preference riêng tư của ứng viên.

## Golden và synthetic

`fixtures/matching/golden/index.json` hợp nhất 5 suite. Bao phủ eligibility, reverse rejection, reciprocal, goals/shared tags, cold start, exploration, fallback, phần học và controls M7, decay, consent, evidence deletion và lý do. M8 thêm 8 trường hợp nhãn viết tay. Những fixture trước đó giữ kỳ vọng và partial order, bao gồm đồng hạng. Các kỳ vọng được ghi là developer/AI proposed. Chưa có danh sách từng ca được con người phê duyệt. Số assertion theo suite chồng lấp, nên không quy đổi thành số case độc lập.

Synthetic tạo năm nhóm hành vi theo chủ đề chung, mục tiêu, xu hướng trả lời, chọn lọc và người mới. Xác suất tương tác và phản hồi do simulator tự đặt. Có hồ sơ thiếu dữ liệu, thiên lệch theo mức phổ biến, vị trí và hoạt động, lượt lưu/bài hashtag tổng hợp, swipe, match và hội thoại. Mô phỏng quyền tắt, epoch cũ, dữ liệu hết hạn, retry, chậm khả dụng và attribution thiếu. Synthetic chỉ phục vụ kiểm tra thuật toán, schema và throughput.

## Feature schema, nguồn thời gian và nhãn

`matching-features-v1` tách cờ thiếu khai báo viewer/candidate, đặc trưng hai người như age/goal/shared tags, reverse preference, context và exposure. `null` biểu thị thiếu. Key liên kết được dùng cho join, split và dedup ngoài feature vector. Candidate coverage và propensity chỉ theo cơ chế quan sát. `selection_probability` có điều kiện trên pool đã xếp, không đo xác suất nhìn thấy. V3 có re-rank inputs tổng hợp chỉ trong synthetic. Real để `behavioral_affinity=null`.

T0 là serve time cho directed/mutual và match time cho bài toán trò chuyện. Trường ranking time và feature availability lấy từ snapshot hoặc context đã tồn tại ở lúc serve. Ledger availability là thời điểm pipeline có thể đọc hàng đã xử lý, tách riêng với thời điểm feature tồn tại. Record đến sau as-of chưa dùng được. Các mốc impression, quyết định, match và outcome chỉ dùng cho nhãn và audit. Join dùng directed pair, slate và presentation, gồm detail có parent grid. Fallback lấy policy từ sự kiện served.

| Bài toán | Positive | Negative và trạng thái khác |
| --- | --- | --- |
| Directed | RIGHT/SUPER đã commit, có attribution | LEFT explicit có attribution. Serve chưa thấy là unobserved. Đã thấy chưa quyết định là undecided. Swipe unknown không biến thành LEFT. |
| Mutual | Match quy thuộc đúng presentation trong 7 ngày | Synthetic có negative khi đủ cửa sổ, đối phương có cơ hội và tracking đủ. Real giữ immature hoặc censored khi không có bằng chứng đủ về coverage, kể cả khi không thấy match sau 7 ngày. |
| Two-way | Hai bên gửi tin người dùng hợp lệ trong 7 ngày từ match, còn hiệu lực theo recall đã khả dụng tại as-of | Cửa sổ mở là immature. Real thiếu coverage là censored. New/reused tách bằng metadata. SYSTEM và tin trước match bị loại. |

Train negative sampling mặc định giữ toàn bộ. Tùy chọn chỉ downsample train negative có nhãn, theo hash của seed, bài toán, surface và ngày UTC. Lưu xác suất giữ trên mỗi hàng. Chia theo ngày theo tỷ lệ mục tiêu 70/15/15, bỏ pair/slate qua biên và các dòng có cửa sổ nhãn chồng biên. Báo overlap người dùng thay vì giả định temporal split đồng nghĩa không trùng người. Cold-start holdout lọc riêng hai người chưa xuất hiện trước test trong phạm vi dữ liệu có thể quan sát.

## Version, lifecycle và readiness

Manifest giữ ID, version, source, ngày tạo, as-of, schema, policy, consent, seed, sampling, row count, SHA-256, Git HEAD và fingerprint code Python, lineage và hạn dùng tối thiểu nguồn. Registry real cần enrollment đã xác minh, email verified, tài khoản active, hai grant và hai epoch. Quy ước email/tên thử nghiệm được lọc thêm. Dataset tổng hợp không có đường nhập file vào registry real. Export dùng statement snapshot chung cho backlog và corpus, từ chối nếu có evaluation work hợp lệ đang chờ hoặc heartbeat quá hạn khi có dữ liệu. Rỗng vẫn hợp lệ.

DB dùng khóa phối hợp cho export, truy cập, revoke và retention. Revoke vô hiệu hóa dataset có participant liên quan và gỡ payload trong transaction. Hết hạn bị chặn ngay khi đọc và cleanup xóa payload sau đó. Gỡ enrollment cũng vô hiệu hóa dataset. Regrant không khôi phục document. HMAC dùng domain riêng và thay đổi theo dataset. Đây là pseudonymization, nên rows real chỉ tiếp tục ở DB. Không xử lý xóa backup hoặc artifact của công cụ ngoài registry. Không có dataset production nào được tạo trong lượt này.

Quality report có count theo task, policy, surface, split, cold start, label distributions, missing rate, duplicate/unknown rate, source exclusions, freshness, snapshot coverage và leakage checks. Readiness đề xuất ngưỡng có positive/negative, match trưởng thành, two-way, số user/pair, surface, split, snapshot và coverage consent/tracking. Export real hiện chưa xác minh được continuous tracking nên trạng thái phải giữ `NOT_READY` cho đến khi có cơ chế chứng minh coverage. Không có số accuracy trong trường hợp 0 rows.

Evaluation tính P/R/NDCG@K trên slate đủ nhãn. So sánh baseline bốn policy trên common support. Classification có PR-AUC theo average precision, ROC-AUC và prevalence với khoảng Wilson. Log Loss, Brier, calibration chỉ dùng khi có vector xác suất hợp lệ. Baseline điểm thô không tự biến thành xác suất. Báo coverage, cold start và HHI exposure. Không suy luận counterfactual từ các rows thiên lệch hoặc thiếu propensity. Nhóm quá ít slate đủ nhãn báo `NOT_READY`.

## Kế hoạch M9

Ngay khi có dữ liệu real đủ điều kiện, bắt đầu với logistic regression regularized cho directed preference để có baseline xác suất dễ kiểm tra. So sánh mô hình cây như GBDT chỉ khi split validation đủ và consent/coverage cho phép. Fit encoder và calibration trên train/validation, cố định held-out cho lần đánh giá cuối. Mutual và conversation dùng model riêng khi có đủ loại nhãn trên từng bài toán. So sánh theo band độ lạnh, surface và policy, với confidence interval theo cụm user/pair và baseline hiện hữu. Thiết kế đăng ký artifact, đường gỡ khi revoke và rollout riêng ở M9 trước khi kích hoạt.

## Tệp và lệnh

- Python và unit mới ở `ml/gan_matching/`. CLI, manifest, synthetic generator, features/labels, split, quality, metrics, gate và benchmark.
- Golden index và 8 case mới ở `fixtures/matching/golden/{index,offline-labels}.json`.
- Exporter và vòng đời ở `server/scripts/matchingDatasets.cjs`, `server/modules/ai_data/services/matchingDatasetLifecycle.js`, migration `20260025_matching_datasets.js` và fixture `server/tests/fixtures/matchingDatasetQA.cjs`. Cập nhật `matchingDeletion.service.js` và `server/package.json`.
- Các lệnh tạo manifest, sinh synthetic, validate, evaluate, readiness và export real nằm trong [README của pipeline](../../ml/gan_matching/README.md).

## Kết quả QA và benchmark

PostgreSQL QA chạy M0–M7 rồi áp migration 25. Fixture xác nhận dataset 0 dòng, kiểm tra schema/manifest, khóa đọc sau revoke và regrant, chặn hết hạn trước cleanup, xóa payload khi retention, vô hiệu hóa khi gỡ enrollment và loại tài khoản QA dù có grant. CLI real xác nhận `VALID` cho 0 dòng và `NOT_READY` khi đánh giá. Tài khoản, bài, registry, lineage và ledger kiểm tra đều về 0 trước khi dừng container. Production và DB development không được sử dụng cho lượt QA này. Vì không có người dùng real, nhánh xuất corpus real có dữ liệu chưa được xác minh bằng dữ liệu thật. E2E có dữ liệu chạy bằng synthetic.

Hồi quy Matching M0–M7 đạt trên API Express/PostgreSQL, gồm Golden legacy/hybrid, behavior M5, outcome/social M6, ranking/consent M7 và các bộ worker crash/concurrency M5–M6. Backend 78/78, frontend 394/394 và Python M8 7/7. Giao diện không đổi trong M8.

| Hồ sơ | Event mô phỏng | Examples sau split | Có nhãn | Thời gian | Peak Python | Common support |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 1.000 | 322 | 185 | 0,030 s | 3,9 MB | 1 slate, NOT_READY |
| 750 | 25.000 | 9.245 | 5.355 | 1,178 s | 64,4 MB | 15 slate |
| 1.000 | 50.000 | 18.263 | 10.727 | 2,468 s | 127,5 MB | 40 slate |

Benchmark seed 37 trên Python 3.11, Windows, một máy. Thời gian gồm sinh input, tạo/split/validate examples, serialize trong bộ nhớ và evaluate. Peak là Python allocations qua `tracemalloc` trong lượt đo riêng, chưa gồm bộ nhớ tiến trình ngoài Python hoặc I/O PostgreSQL. Hai lượt xác nhận cùng checksum. Run 25.000 event có train/validation/test lần lượt 6.244/1.349/1.652. Trong đó có 1.239 cold-start records, không trùng pair/slate giữa các split. Audit ghi 415 event lặp, 85 unknown attribution, 158 event chưa khả dụng tại as-of, 209 hết hạn và 7.909 bị loại do consent mô phỏng. Directed có 1.039 positive và 3.015 negative. Hai-way chỉ có 2 positives, nên ngay cả synthetic cũng không có đủ support ở mọi phân nhóm.

Trên 15 slate common support của bản 25.000 event, NDCG@3 của random/v1/v2/v3 lần lượt là 0,444/0,497/0,483/0,483. Khoảng bootstrap của các baseline giao nhau. Số này kiểm tra pipeline tính đúng đầu ra so sánh trên fixture. Nó không cung cấp bằng chứng chất lượng Matching với người dùng thật. Gate M9 vẫn **NOT_READY**.
