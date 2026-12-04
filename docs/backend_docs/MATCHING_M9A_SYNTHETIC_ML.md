# Gần AI Matching M9A — Huấn luyện và shadow QA

## Phạm vi và điều kiện học

M8 đã được duyệt. M9A huấn luyện thử hai mô hình chỉ trên dữ liệu synthetic có nhãn. Bài toán là `P(RIGHT hoặc SUPER | quyết định Discover đã quan sát)`. LEFT có attribution là nhãn âm. Undecided, unseen, incoming likes và unknown attribution nằm ngoài thí nghiệm này. Xác suất phụ thuộc vào nhóm đã được giới thiệu, đã chú ý và đã quyết định, nên không thể dùng để diễn giải tỷ lệ tương hợp. Mutual match và two-way conversation vẫn `NOT_READY` cho model.

Pipeline dùng M8 để kiểm tra checksum, pair/slate overlap, time embargo và feature availability. Chọn đặc trưng chung giữa offline và serving gồm reverse fit, goal compatibility, shared interest count và hai cờ thiếu khai báo. `directed-discover-v1` mã hóa category và cờ thiếu theo thứ tự cố định, dùng validator giống nhau ở training và inference. Lấy feature serving từ snapshot của ứng viên đã qua eligibility. Không dùng ID, trường outcome, rõ hay ngầm về độ phổ biến, position, propensity, surface như shortcut, policy hay learned affinity của M7. Synthetic-only inputs của baseline M8 không được dùng. Tín hiệu từ scope bỏ phiếu mục đích cá nhân hóa của M7 không được đưa vào.

## Huấn luyện đã chạy

Logistic Regression dùng standardization fit tại train, regularization L2 và thử C = 0,05/0,5/2. LightGBM binary dùng max depth 2 hoặc 3, learning rate 0,05/0,10, min child 25, lambda 2 và early stopping 12 vòng. Ba cấu hình mỗi model được chọn theo validation log loss. Ngưỡng phân loại tối ưu F1 trên validation. Holdout không tham gia chọn hyperparameter, ngưỡng hay feature. Train chỉ nhận nhãn chưa downsample và giữ prevalence gốc. Các thí nghiệm dùng một luồng LightGBM và seed ghi trong manifest.

| Hồ sơ và seed | Input events | Train dương/âm | Validation dương/âm | Test dương/âm | Cold start test | Fit hai model và curves | Peak tiến trình |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 750, 37 | 25.000 | 631/1.805 | 185/573 | 127/386 | 395/513 | 0,68 s | 228 MB |
| 1.000, 37 | 50.000 | 1.326/3.699 | 344/990 | 263/729 | 695/992 | 1,56 s | 296 MB |
| 750, 61 | 25.000 | 624/1.730 | 182/544 | 139/420 | 345/559 | 0,41 s | 228 MB |

Python 3.11, scikit-learn 1.7.2 và LightGBM 4.6.0 trên Windows. Thời gian bảng đo từ mã hóa đến ghi model và báo cáo, sau khi import và dựng dataset. RAM gồm dữ liệu, thư viện và tiến trình Python. Test seed 37 cỡ 750 có 31,6% goal/shared count/cờ khai báo thiếu và 46,6% reverse fit thiếu. Cỡ 1.000 lần lượt khoảng 30,2% và 47,2%. Prevalence test 24,8–26,5%. Replay seed 37 cỡ 750 cho tham số logistic và cấu trúc cây giống hệt. ID model và run mới ở mỗi lượt, nên checksum toàn file khác.

### So sánh held-out synthetic

| Run | Model | PR-AUC (AP) | ROC-AUC | Log loss | Brier | Precision / Recall / F1 | NDCG@3 |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: |
| 750/37 | Logistic | 0,339 | 0,596 | 0,5481 | 0,1816 | 0,249 / 0,921 / 0,392 | 0,612 |
| 750/37 | LightGBM | 0,336 | 0,590 | 0,5500 | 0,1824 | 0,248 / 1 / 0,397 | 0,595 |
| 1.000/37 | Logistic | 0,298 | 0,529 | 0,5762 | 0,1939 | 0,265 / 1 / 0,419 | 0,585 |
| 1.000/37 | LightGBM | 0,294 | 0,538 | 0,5757 | 0,1937 | 0,265 / 1 / 0,419 | 0,518 |
| 750/61 | Logistic | 0,305 | 0,554 | 0,5572 | 0,1855 | 0,249 / 1 / 0,398 | 0,572 |
| 750/61 | LightGBM | 0,287 | 0,527 | 0,5593 | 0,1862 | 0,249 / 1 / 0,398 | 0,568 |

Baseline hằng số dự đoán prevalence của train có test log loss lần lượt 0,5600, 0,5783 và 0,5616. Xếp hạng chỉ trên 15/40/20 slate đủ nhãn. Ví dụ ở 750/37, P@3/R@3 lần lượt là 0,378/0,756 cho logistic và 0,356/0,689 cho LightGBM. Confusion matrix theo thứ tự `[[TN,FP],[FN,TP]]`: 750/37 là `[[33,353],[10,117]]` và `[[0,386],[0,127]]`. Cả hai ở 1.000/37 là `[[0,729],[0,263]]`; cả hai ở 750/61 là `[[0,420],[0,139]]`. Các lần dự đoán mọi hàng là positive cho thấy F1 validation đơn lẻ chưa đủ để chọn operating point. Kết quả thay đổi giữa seed. Không có model được chọn để phục vụ.

Learning curve 750/37 ở 609/1.218/1.827/2.436 rows có validation loss logistic 0,5681/0,5557/0,5507/0,5490 và LightGBM 0,5603/0,5517/0,5500/0,5478. Báo cáo JSON lưu train/validation curve, từng trial, calibration theo bin, Wilson interval của prevalence, cold start, thiếu snapshot và từng policy. Surface đánh giá là Discover; không có nhận định cho incoming likes. Chưa có CI chênh model theo cluster. Hai seed chỉ cho thấy mức dao động trên simulator.

Logistic coefficients là trọng số sau standardization. LightGBM importance là gain từ cây. Các bảng nằm trong `report.json` theo từng run, cạnh confusion và calibration. Chúng giúp kiểm tra shortcut và giá trị thiếu, không chứng minh quan hệ nhân quả. Position/propensity/popularity bị loại bằng allowlist. Dữ liệu thiếu có thể vẫn làm proxy cho cơ chế quan sát, nên báo cáo riêng missing groups. Chưa chạy permutation importance.

## Registry, inference và quy trình

Model JSON portable lưu scaler/coefficient hoặc cấu trúc cây. Không dùng pickle hoặc chạy mã từ artifact. Manifest ghi model ID, version, algorithm, dataset ID và SHA-256, schema M8/serving, config, seed, code version, metrics, checksum artifact, lineage run và trạng thái QA. Registry synthetic là thư mục local đã gitignore, tách khỏi các bảng production. Logistic khoảng 1,2 KB; LightGBM 6,7–30,8 KB. Validator yêu cầu mã băm tin cậy được chỉ định từ ngoài, kiểm tra metadata, kiểu feature và giới hạn batch. Tất cả artifact khai báo `deployment_eligible=false`; CLI từ chối promotion.

Node gọi một tiến trình Python cho một batch shadow, với timeout, chặn output quá lớn và xác thực shape xác suất. Không cần GPU, API riêng hoặc microservice. Parity của Python phục vụ với thư viện train trên tối đa 128 hàng mỗi model mỗi run có sai số tuyệt đối tối đa khoảng 1,12e-16. Hook Discover chỉ chạy sau khi thứ tự M4/M7 đã quyết định, chỉ bật bằng cờ trên DB test loopback và fixture có ID dành riêng. Nếu lỗi, timeout hoặc chưa được duyệt, kết quả Discover vẫn được trả như thường. Shadow chỉ log latency, số ứng viên/giá trị thiếu và chênh thứ tự tổng hợp.

Quy trình local là xác thực dataset → gate → train synthetic → evaluate → candidate artifacts → duyệt checksum cho QA shadow → đo → rollback bằng gỡ marker hoặc tắt flag. Training được gọi thủ công, không có auto-promotion. Với real, M8 registry chỉ mở dữ liệu hợp lệ qua `withDataset`. Migration 27 tự chuyển phiên bản model tham chiếu qua AiTrainingRun thành DEPRECATED khi dataset bị invalidated. Dữ liệu liên kết vẫn là lineage audit. M9A chưa có loader hay chiến lược deployment model real. Xóa dataset không chứng minh đã loại ảnh hưởng khỏi tham số đã học.

## Tracking và real readiness

Migration 26 thêm lịch sử aggregate worker và marker pause/resume, giới hạn bằng retention. Cho phép ghi theo phút với `MATCHING_TRACKING_HISTORY=1` và ghi thêm khi worker báo lỗi. CLI hiện khoảng quan sát, gap, backlog và failure indicator. Marker ghi lại tình trạng vận hành theo thời gian; không chuyển capture sang fail-open. Chưa có bằng chứng coverage end-to-end theo participant/cặp, và chưa có bộ đếm chính xác số event mất trong outage DB. Vì vậy gate real vẫn `NOT_READY` và outcome thiếu dữ liệu giữ censored. Xuất QA qua cùng reader có lọc riêng account fixture, consent/epoch/availability giống real, đánh dấu `qa_fixture` và không đăng ký vào registry real.

Blocker trước pilot gồm backup/restore giữ hiệu lực revoke, chính sách dừng model đã học từ corpus bị invalidated, isolation khi capture lỗi, tải đồng thời và lock contention, backlog trong thực tế, review Golden từng ca và chính sách bật ranking-v3 theo cohort. M9B cần coverage tại từng mốc dự báo, đủ real labels theo readiness hiện có, lớn hơn một seed/simulator, consent scope rõ ràng và dấu lineage tới artifact. Dùng logistic làm baseline đầu tiên, sau đó đánh giá có kiểm soát model cây theo calibrated probabilities, nhóm cold start và threshold theo mục đích. Chỉ xem xét canary sau approval và rollback drill.

## Kiểm chứng QA

PostgreSQL cô lập áp migration 26–27. Golden và hồi quy M0–M8 đạt trên API, gồm worker crash/lease, hết hạn, grant và revoke. Unit đạt 80/80 backend, 394/394 frontend và 10/10 Python. Python tái lập đúng payload hai model. CLI từ chối promote synthetic và xác nhận prediction batch. QA exporter xuất corpus fixture không rỗng có một LEFT quan sát, gỡ nhãn sau revoke/regrant, giữ real 0 dòng, và xác nhận model fixture liên kết bị đánh dấu DEPRECATED sau expiry. Tài khoản, bài, ledger, dataset, training run và model fixture về 0 trước khi dừng container.

Shadow gọi trực tiếp service Discover thật với PostgreSQL. Mỗi model chạy 8 batch, 5 ứng viên mỗi batch. Logistic p50/p95 186,9/251,8 ms, LightGBM 198,8/247,3 ms. Số này gồm Python cold start, chưa đủ mẫu để ước lượng tail production. Trong slate được báo, thứ tự thử nghiệm đổi 5/5 vị trí với logistic và 0/5 với LightGBM. Cả hai lượt ghi 5 giá trị thiếu trong 25 feature cells. Ép lỗi checksum, timeout và rollback đều giữ thứ tự API và event count như đối chứng. Shadow QA dùng timeout 5 giây sau khi lượt đầu ở 1,5 giây không ổn định trên Windows. Timeout chỉ ảnh hưởng phép đo nền. Chưa benchmark tải nhiều phiên hoặc bộ nhớ riêng của tiến trình inference.

Các run đầy đủ ở `ml/gan_matching/runs/m9a-750-seed37/`, `m9a-1000-seed37/`, `m9a-750-seed61/` và `m9a-replay-seed37/`. Thư mục run giữ report, hai model và hai manifest theo từng lượt.

## Tệp triển khai

- Python training, scoring portable và CLI trong `ml/gan_matching/{training,model,ml_cli}.py`, cấu hình `requirements-m9.txt` và tests `tests/test_model.py`. Bridge M8 nhận thêm provenance QA.
- Migration `20260026_matching_tracking_health.js` và `20260027_matching_model_invalidation.js`. Service `matchingTrackingHealth.js`, `matchingShadow.js`, cập nhật `matchingDeletion.service.js` và Discover.
- CLI `matchingML.cjs`, cập nhật `matchingDatasets.cjs`, `matchingEventWorker.cjs`, `server/package.json`. Kiểm thử `matchingShadow.test.cjs` và `matchingMLQA.cjs`.

## Lệnh thực tế

Chạy từ gốc repo. Có thể cài vào môi trường Python riêng theo `requirements-m9.txt`.

```powershell
python -m pip install -r ml/gan_matching/requirements-m9.txt
python -m ml.gan_matching.ml_cli train-synthetic --users 750 --events 25000 --seed 37 --output ml/gan_matching/runs/my-run
$m = 'ml/gan_matching/runs/my-run/logistic.manifest.json'
$pin = (Get-Content -Raw $m | ConvertFrom-Json).artifact_sha256
python -m ml.gan_matching.ml_cli evaluate $m --sha256 $pin
'{"feature_schema":"directed-discover-v1","rows":[{"reverse_fit":true,"goal_compatibility":"aligned","shared_interest_count":2,"missing_viewer_interests":false,"missing_candidate_interests":false}]}' | python -m ml.gan_matching.ml_cli predict $m --sha256 $pin
python -m ml.gan_matching.ml_cli approve-shadow $m --sha256 $pin
node server/tests/fixtures/matchingMLQA.cjs $m
python -m ml.gan_matching.ml_cli rollback-shadow $m --sha256 $pin
python -m unittest discover -s ml/gan_matching/tests -v
```

Khi vận hành QA, pin phải được đối chiếu với checksum đáng tin cậy từ khâu build. Fixture cần biến kết nối của DB test cô lập như các suite M8. Trong `server/`, dùng `npm.cmd run matching:ml -- tracking`, `pause`, `resume` hoặc `readiness <dataset-id>`. CLI đánh giá report đã được ghi với artifact. Huấn luyện lại cần một thư mục output mới.
