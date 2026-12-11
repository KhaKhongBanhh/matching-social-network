# Bộ đánh giá local cho AI Matching từ bio tiếng Việt

Bộ dữ liệu kiểm tra khả năng đưa ứng viên phù hợp lên đầu danh sách Khám phá khi bổ sung bio tiếng Việt. Mốc so sánh chạy trực tiếp bộ chấm điểm `matching-v2` trong backend, trên nhóm ứng viên giả định đã qua bộ lọc. Có thể dùng công cụ này để chấm kết quả từ embedding và LLM sau khi tích hợp.

## Dữ liệu và cách đọc nhãn

- `fixtures.json` chứa **12 hồ sơ người xem**, **72 hồ sơ ứng viên** và **144 lượt chấm cặp**. Mỗi chủ đề có hai người xem cùng đánh giá 12 ứng viên.
- Nhóm `development` có 6 lượt trên các chủ đề đi núi, chăm cây, làm bánh, khám phá quán, nhiếp ảnh và đọc sách. Nhóm `check` có 6 lượt với người và nhóm ứng viên khác. Chủ đề gồm đạp xe, sửa đồ, trò chơi bàn, học ngoại ngữ, cơm nhà và hoạt động cộng đồng.
- `labels.json` chứa nhãn đã qua lượt Codex rà lại từng cặp. **2** là có hoạt động hoặc sở thích cụ thể phù hợp và mục tiêu hẹn hò tương thích hoặc mở. **1** là có liên hệ một phần, bằng chứng còn chung chung hoặc thiếu chi tiết mà người xem nêu rõ. **0** là ít căn cứ để ưu tiên hoặc có mâu thuẫn rõ, chẳng hạn một bên tìm bạn hẹn hò còn bên kia nói chỉ tìm bạn.
- Các nhãn là đánh giá giả định theo hồ sơ. Lượt rà do cùng trợ lý thực hiện, chưa có xác nhận của người chấm độc lập và chưa đo hành vi hai bên thật sự thích nhau. Chỉ dùng `development` để chọn cách tính điểm. Chốt cấu hình trước khi đối chiếu với `check`, và dùng một tập độc lập mới nếu đã xem kết quả `check` để sửa mô hình.

## Lượt rà nhãn

Đã chấm lại **144 cặp** từ hồ sơ rồi mới đối chiếu nhãn trước. Có **24 thay đổi**, gồm 9 ở development và 15 ở check. Bảng `label-review.csv` ghi mã người xem, mã ứng viên và điểm trước/sau cho từng thay đổi.

- **Từ 2 xuống 1.** “Dã ngoại ở rừng” có liên hệ với trekking đường dài, nhưng chưa cho thấy ứng viên thích đi đường dài. Tương tự, “luyện giao tiếp và sửa phát âm” là dấu hiệu liên quan, song hồ sơ chưa nêu rõ đó là tiếng Anh.
- **Từ 1 lên 2.** Người xem thích tự sửa đồ cũ và ứng viên ghi “thích sửa lại món đồ để dùng tiếp”. Hai hồ sơ có hoạt động cụ thể trùng nhau.
- **Từ 1 xuống 0.** Ứng viên mê đạp xe nhưng ghi rõ “chỉ tìm bạn tập chung”, trong khi người xem tìm quan hệ lâu dài.

## Mốc so sánh

| Nhóm | Lượt gợi ý | Precision@5 | NDCG@5 |
|---|---:|---:|---:|
| Development | 6 | 60,00% | 0,691 |
| Check | 6 | 63,33% | 0,726 |

Mốc trước khi rà có Precision@5 lần lượt 63,33% và 66,67%. Các số mới dùng nhãn đã rà. Thứ tự gợi ý của `matching-v2` trong từng lượt giữ nguyên.

Precision@5 đếm ứng viên nhãn 2 trong 5 vị trí đầu. NDCG@5 dùng cả ba mức nhãn và cho trọng số cao hơn nếu hồ sơ phù hợp xuất hiện sớm. Cả hai lấy trung bình theo người xem. Mốc này dùng toàn bộ nhóm ứng viên sau bộ lọc, giả định các bên đều phù hợp tiêu chí ngược, và lấy thứ tự trước khi chọn vị trí khám phá ngẫu nhiên. Hai chỉ số phản ánh bài tập xếp hạng trên hồ sơ hư cấu và có cách gán nhãn khác các thí nghiệm Speed Dating hoặc M9A.

Một số lượt có ít hơn năm ứng viên đạt nhãn 2. Vì vậy, Precision@5 tối đa với thứ tự lý tưởng là **28/30 (93,33%)** ở development và **27/30 (90,00%)** ở check. Ví dụ, lượt tìm người luyện nói tiếng Anh chỉ có hai ứng viên đạt nhãn 2. Lượt đó có thể đạt tối đa **2/5 (40%)**, và `matching-v2` đã tìm được cả hai trong năm gợi ý đầu.

## Chạy lại bằng Windows PowerShell

Từ thư mục gốc dự án, dùng Node.js để chạy và đối chiếu với `baseline.json`.

```powershell
node ml/matching_bio_eval/evaluate.cjs
```

Khi mô hình mới xuất kết quả, truyền file đó để chấm bằng cùng bộ nhãn.

```powershell
node ml/matching_bio_eval/evaluate.cjs --ranking .local-run/matching-bio-embedding.json
```

File đầu vào của tùy chọn `--ranking` có ba trường. `model` là tên thí nghiệm, `fixtures_sha256` lấy từ báo cáo mốc, và `rankings` ánh xạ mỗi mã người xem đến danh sách **toàn bộ** mã ứng viên trong nhóm theo thứ tự mới. Với mô hình chỉ đổi thứ tự top 10, nối phần còn lại theo thứ tự mốc. Gửi mô hình thông tin từ `fixtures.json` và dùng `labels.json` ở bước chấm. Công cụ kiểm tra checksum, độ phủ và các mã trùng hoặc ngoài nhóm trước khi tính điểm.

## Embedding local

Backend có chế độ QA xếp hạng theo bio cho hồ sơ thử nghiệm trong cơ sở dữ liệu loopback `gan_matching_m01_test`. Chỉ tài khoản hư cấu chỉ định qua `MATCHING_BIO_QA_VIEWER` dùng chế độ này. Dịch vụ nhận bio và tên thẻ sở thích tiếng Việt, dùng Multilingual E5 để tính cosine và giữ vector trong bộ nhớ tiến trình. Các hồ sơ được xếp lại trong cửa sổ tối đa 20 ứng viên đã qua bộ lọc, theo nhóm có cùng mức phù hợp hai chiều và cùng mức khớp mục tiêu. Bio trống giữ vị trí của nó. Nếu dịch vụ không phản hồi trong 1 giây, backend dùng thứ tự `matching-v2`.

Mô hình dùng [ONNX lượng tử hóa và tokenizer tương ứng do Multilingual E5 cung cấp](https://huggingface.co/intfloat/multilingual-e5-small/tree/ccc66d3/onnx). Đặt tokenizer dưới tên `tokenizer.json` cùng thư mục với tệp ONNX. Trong Windows PowerShell ở thư mục gốc dự án, cài thư viện và chạy dịch vụ.

```powershell
& .\ml\.venv\Scripts\python.exe -m pip install -r ml/matching_bio_eval/requirements-embedding.txt --target .local-run/matching-embedding/deps
$env:PYTHONPATH = (Resolve-Path .local-run/matching-embedding/deps).Path
& .\ml\.venv\Scripts\python.exe -B ml/matching_bio_eval/embedding_service.py --model-file .local-run/matching-embedding/model/e5-int8.onnx
```

Trong cửa sổ PowerShell thứ hai, chạy đánh giá trên cùng hồ sơ và nhãn.

```powershell
node ml/matching_bio_eval/run_embedding.cjs
```

Bộ chạy thử bốn mức trọng số trên development, chọn theo Precision@5 rồi NDCG@5, sau đó áp dụng mức đã chọn lên check. `MATCHING_BIO_QA_WEIGHT` dùng để đặt cùng trọng số trong lần thử backend. Các số thời gian của bộ chạy đo lời gọi dịch vụ local, gồm cả lượt có và chưa có vector trong bộ nhớ. Chúng chưa đại diện cho thời gian tải trang hoặc hiệu năng VPS.

### Kết quả chạy với mô hình thật

| Tập | Precision@5 luật | Precision@5 embedding | NDCG@5 luật | NDCG@5 embedding |
|---|---:|---:|---:|---:|
| Development | 60,00% | 66,67% | 0,691 | 0,787 |
| Check | 63,33% | 66,67% | 0,726 | 0,821 |

Bốn mức trọng số có Precision@5 development bằng nhau. Mức 1 có NDCG@5 cao nhất và được đặt làm mặc định QA. Trong cùng nhóm có mức phù hợp hai chiều và mức khớp mục tiêu giống nhau, ứng viên có bio được xếp theo cosine. Điểm luật giữ vai trò khi xác định thứ tự nền, nhóm so sánh và các vị trí ngoài cửa sổ xếp lại.

Trong tập check, số hồ sơ phù hợp rõ vào top 5 tăng từ 19 lên 20 trên 30 vị trí. Một lượt tăng hai hồ sơ, một lượt giảm một hồ sơ, bốn lượt giữ nguyên số lượng. Báo cáo `embedding-results.json` lưu kết quả từng lượt, checksum mô hình, tokenizer, dữ liệu và nhãn.

Hai lần chạy với mô hình ONNX thật cho cùng kết quả xếp hạng. Kiểm thử `server/tests/fixtures/matchingBioEmbeddingQA.cjs` với PostgreSQL tạm đã kiểm tra thứ tự demo, cách ly tài khoản, chặn, bio trống và dịch vụ tắt. Bộ kết quả là phép thử trên hồ sơ hư cấu; các nhãn đã qua một lượt Codex rà và chưa có người chấm độc lập. Chưa thử trên trình duyệt hoặc VPS.

## LLM xếp hạng lại trong QA local

Nếu bật `MATCHING_BIO_LLM_QA=1` trên backend QA, sau khi xếp bằng embedding, backend gửi tối đa 10 hồ sơ đầu có bio tới llama.cpp trên loopback. LLM nhận văn bản và mục tiêu hẹn hò kèm chỉ số tạm trong yêu cầu, rồi trả thứ tự dưới dạng JSON. Backend chỉ áp dụng hoán vị hợp lệ trong cùng nhóm mức phù hợp hai chiều và mục tiêu. Hồ sơ thiếu bio và vị trí ngoài cửa sổ giữ nguyên. Nếu LLM bận, lỗi, trả thiếu hoặc vượt 2,5 giây, backend trả danh sách embedding. Chế độ embedding vẫn được bật riêng theo tài khoản fixture như trên.

Thử nghiệm dùng [Gemma 3 270M Instruct Q8_0](https://huggingface.co/ggml-org/gemma-3-270m-it-GGUF/blob/e7647be17ae1108f2f605ed061ca0608b171afff/gemma-3-270m-it-Q8_0.gguf) và [llama.cpp](https://github.com/ggml-org/llama.cpp/tree/master/tools/server) trên CPU. Chạy dịch vụ ở `127.0.0.1`, cổng 8767, rồi gọi bộ đánh giá từ Windows PowerShell. Bộ đánh giá lấy thứ tự đầu vào từ báo cáo embedding đã lưu và kiểm tra checksum trước khi đo.

```powershell
& .\.local-run\matching-llm\runtime\llama-server.exe -m .local-run/matching-llm/gemma-3-270m-it-Q8_0.gguf --host 127.0.0.1 --port 8767 --threads 4 --parallel 1 --ctx-size 4096 --n-gpu-layers 0 --no-webui
node ml/matching_bio_eval/run_llm.cjs
```

### Kết quả với Gemma 3 270M

Hai lượt chạy đều trả thứ tự hợp lệ cho cả 12 truy vấn. Thứ tự giống embedding trong cả 12 lượt, nên trên tập check, Precision@5 vẫn là **66,67%** và NDCG@5 vẫn là **0,821**. Độ trễ riêng của lời gọi LLM trên máy phát triển có trung vị **1,35–1,44 giây** và p95 **1,53–1,72 giây** giữa hai lượt, mỗi lượt 12 mẫu. `llm-results.json` lưu lần chạy gần nhất và checksum trọng số.

Trong một phép thử riêng trên tám hồ sơ thuộc tập development, Gemma lặp lại thứ tự được cung cấp ở cả hai cách đưa hồ sơ vào, theo chiều xuôi và chiều đảo. Kết quả này áp dụng cho mô hình và prompt đã thử. Đề xuất giữ embedding làm chế độ demo mặc định. Có thể bật LLM riêng trong QA để tiếp tục thử.

QA qua PostgreSQL thật đã kiểm tra phản hồi LLM hợp lệ, cửa sổ top 10, cách ly tài khoản và quay về embedding khi cổng LLM sai hoặc dịch vụ tắt. Ba kiểm thử riêng xác nhận backend loại kết quả thiếu, trùng hoặc ngoài danh sách, xử lý quá thời gian, và giới hạn một yêu cầu LLM đồng thời. Chưa đo chất lượng trên hồ sơ thực hoặc hiệu năng VPS.

## Đối chiếu bằng Gemini API

Từ thư mục gốc, chạy trong Windows PowerShell với Node.js 22 trở lên. Nhập key tại lời nhắc ẩn. Lệnh giữ key trong môi trường của tiến trình thử và dọn sau khi chạy. Dữ liệu gửi đến Google chỉ lấy từ các hồ sơ hư cấu trong `fixtures.json`.

```powershell
& .\ml\matching_bio_eval\run_gemini.ps1
```

Bộ thử dùng [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) và cùng prompt, cửa sổ 10 hồ sơ, bộ nhãn và ràng buộc xếp hạng như thử nghiệm Gemma. Tối đa 12 lời gọi, cách nhau 13 giây để giảm nguy cơ vượt giới hạn API. API có tối đa 20 giây xử lý mỗi lượt. Báo cáo in riêng p95 của lời gọi API, bỏ thời gian chờ giữa lượt, và đếm số lượt hợp lệ trả trong 2,5 giây để đối chiếu với ngân sách của bản demo. Kết quả JSON ghi vào `.local-run/matching-gemini/`. Công cụ dừng nếu API từ chối key, tham số, model hoặc quota và chỉ in mã HTTP.

### Kiểm thử Gemini trong luồng Khám phá

Bản QA dùng tuyến HTTP thật của ứng dụng, xác thực JWT, PostgreSQL thử nghiệm và dịch vụ E5 local. Gemini chỉ được gọi khi bật provider `gemini` cho tài khoản fixture trong môi trường QA. Backend trả `matching_ai_method` là `embedding-gemini` khi Gemini trả thứ tự hợp lệ. Khi API lỗi hoặc vượt 2,5 giây, backend trả thứ tự embedding và ghi `embedding` cho chế độ đó.

Chạy trong Windows PowerShell tại thư mục gốc.

```powershell
& .\ml\matching_bio_eval\run_gemini_app_qa.ps1
& .\ml\matching_bio_eval\run_gemini_app_qa.ps1 -Live
```

Lệnh đầu dùng phản hồi Gemini giả lập để kiểm tra định dạng, lỗi 429/503, quá thời gian, tài khoản đối chứng, chặn và bỏ qua. Lệnh có `-Live` yêu cầu key ẩn, kiểm tra kết nối bằng một yêu cầu đọc thông tin mô hình, rồi thực hiện **một** yêu cầu xếp hạng bio mẫu qua luồng Khám phá. Các ca lỗi tiếp theo dùng phản hồi giả lập. `PASS Gemini live` xác nhận ứng dụng đã áp dụng thứ tự Gemini. Nếu ứng dụng dùng lại embedding, log `Gemini live fell back to embedding` hiển thị mã HTTP, mã lỗi mạng hoặc `timeout` để chẩn đoán.

Khi `-Live` báo `timeout`, có thể đo bằng `-Live -Measure`. Chế độ đo cho một yêu cầu Gemini thật trên hồ sơ mẫu tối đa 8 giây. `Gemini ranking request` ghi thời gian gọi API và đọc phản hồi. `PASS Gemini measurement` cho biết thứ tự hợp lệ đã được ứng dụng áp dụng trong QA. So sánh trường `Provider time` với ngưỡng 2,5 giây để đánh giá lượt đó theo giới hạn mặc định. Các ca kiểm tra đường lui vẫn dùng hạn 2,5 giây.

Để đo nhiều lượt qua cùng tuyến HTTP, chạy `-Live -Measure -Samples 20`. Lệnh luân phiên các hồ sơ truy vấn mẫu từ sáu nhóm ứng viên, nghỉ 15 giây giữa các lượt và dừng sớm khi Gemini trả HTTP 429 hoặc lỗi cấu hình hay quyền truy cập. Chọn số lượt từ 1 đến 30 theo hạn mức dự án trong AI Studio. Báo cáo ghi số lượt thực hiện, số thứ tự hợp lệ, số lượt phải dùng embedding sau khi gọi Gemini và số lượt chưa gọi được Gemini. Báo cáo so sánh thời gian ghi nhận trong chế độ đo với ngưỡng 2,5 giây. p50/p95 của API chỉ tính lượt có thứ tự hợp lệ. p50/p95 toàn tuyến tính tất cả lượt đã thực hiện.

E5 và PostgreSQL dùng bộ cài local đã tạo trong `.local-run/matching-embedding/`. Các lệnh dọn hồ sơ QA sau phép thử. Log nằm trong `.local-run/matching-gemini/app-qa-*.log`, kể cả khi dừng sớm vì hạn mức.

API QA tự thử các cổng loopback 18765, 27657, 37657 và 48567 nếu cổng trước bị từ chối hoặc đang bận. Dòng `QA API listening` cho biết cổng được chọn.

## Xếp hạng trước trong QA local

Chạy `run_gemini_app_qa.ps1 -Precompute` để kiểm thử với phản hồi giả lập. Thêm `-Live` để thử một yêu cầu Gemini thật trên hồ sơ mẫu. Nhập key qua ô nhập ẩn. Lượt đầu trả thứ tự E5 và bắt đầu gọi Gemini ở nền. Một lượt sau dùng lại kết quả nếu hồ sơ người xem và nhóm ứng viên còn khớp. Cache lưu trong bộ nhớ tối đa 5 phút. Mỗi tiến trình chỉ chạy một yêu cầu nền, giới hạn 20 giây, và chờ 15 giây sau lỗi trước khi thử lại. Khâu lọc và nhóm tương thích tiếp tục dùng dữ liệu mới của mỗi lượt gọi.

Dòng `PASS ... Gemini precompute` ghi thời gian hai yêu cầu HTTP. Thời gian đầu là khi trả E5. Thời gian sau là khi dùng kết quả Gemini đã tính. Chế độ này được bật riêng cho tài khoản và hồ sơ mẫu trong QA local.

## Tập kiểm tra chất lượng mở rộng

Thư mục `expanded/` chứa 30 truy vấn mô phỏng thuộc 18 nhóm, 256 cặp có nhãn và báo cáo E5. Bộ chấm dùng trọng số E5 đã chọn trên tập cũ cho toàn bộ tập mở rộng. Chỉ nhãn 2 được tính là phù hợp trong Precision@5. NDCG@5 dùng cả ba mức nhãn. Trần Precision@5 của tập là 55,33% vì một số truy vấn có ít hơn năm hồ sơ nhãn 2. So các cấu hình trên cùng tập. Nhãn được biên soạn cùng hồ sơ và chưa có người chấm độc lập rà lại.

Chạy Gemini để so với cùng danh sách E5. PowerShell yêu cầu nhập key ẩn, gọi tối đa 30 lượt cách nhau 13 giây và lưu báo cáo `report-expanded-*.json` cùng mã băm bộ dữ liệu và bộ nhãn. Khi Gemini lỗi hoặc trả thứ tự sai, phép chấm dùng thứ tự E5 và đếm lượt đó trong số lượt dự phòng. Xem cả số `Valid rankings` khi đọc chênh lệch chất lượng.

```powershell
& .\ml\matching_bio_eval\run_gemini.ps1 -Expanded
```

## Đo khả năng chọn ứng viên cho Gemini

Tập `retrieval/cases.json` có các nhóm hồ sơ mô phỏng đã qua bộ lọc bắt buộc và có nhãn phù hợp 0–2. Bộ đo dùng cùng Matching v2, mô hình E5 và trọng số đã chọn để so hai cửa sổ E5 là 20 và 40. Hai cấu hình giữ Gemini ở cửa sổ 10 và cùng ràng buộc tương thích của Matching. Một phần các nhóm có hơn 20 hồ sơ để kiểm tra giới hạn của cửa sổ cũ.

Khởi động dịch vụ E5 local theo hướng dẫn ở trên rồi chạy `node ml/matching_bio_eval/retrieval/run.cjs`. Báo cáo có Recall@10 tính trung bình theo truy vấn. Mẫu số là toàn bộ ứng viên nhãn 2 đã qua bộ lọc. Tử số là hồ sơ nhãn 2 có bio trong 10 vị trí có thể được gửi cho Gemini. Precision@5 và NDCG@5 dùng thứ tự E5 trước lượt chọn khám phá ngẫu nhiên. Phép đo này không gọi Gemini.

Runner cũng thử trộn điểm E5 với điểm Matching trong cửa sổ 20. Trọng số được chọn trên `development` theo Precision@5 rồi NDCG@5, trong các phương án giữ Recall@10. `check` chỉ dùng để đánh giá trọng số đã chọn. Các phương án mở rộng và trộn điểm chỉ dùng trong benchmark.

Báo cáo liệt kê mã và vị trí của hồ sơ phù hợp cao bị bỏ sót trên từng truy vấn. Recall@15 là phép kiểm tra độ phủ để xem Gemini có thể nhận thêm hồ sơ phù hợp nếu mở cửa sổ đầu vào. Chỉ số đó chưa cho biết chất lượng top 5 sau Gemini.

## Đo Precision@5 khi mở rộng nguồn ứng viên

`inventory/` giữ nguyên 30 truy vấn và nhãn gốc của `expanded/`. Mỗi truy vấn nhận thêm 10 hồ sơ hư cấu đã có trong ba bộ fixture. Năm hồ sơ đầu đến từ tìm kiếm E5 với cùng mục tiêu. Năm hồ sơ sau đến từ các mục tiêu tương thích hoặc mở, lấy theo tổng nghịch đảo thứ hạng E5 và thứ hạng độ trùng từ/cụm hai từ có trọng số tần suất nghịch. Mỗi danh sách loại bio trùng khi thêm hồ sơ. Thứ tự lọc dùng nội dung hồ sơ, các nhãn bổ sung lưu riêng trong `extra-labels.json`. Các cặp mới do trợ lý chấm, cần rà độc lập. Cả tập có 150 vị trí top 5.

Chạy `node ml/matching_bio_eval/inventory/pool.cjs --score` để tính lại điểm E5 và trần lý thuyết từ thứ tự đã lưu. Để tái tạo thứ tự, dùng `--prepare` trước với E5 ONNX và thư viện Python local của dự án. Lệnh này đối chiếu thứ tự E5 cũ trên từng truy vấn trước khi ghi bộ ứng viên mới.

Trong PowerShell, chạy `& .\ml\matching_bio_eval\run_gemini.ps1 -WiderPool` để gửi tối đa 30 lượt hồ sơ mô phỏng và nhập key ở lời nhắc ẩn. Gemini được xếp hạng tối đa 20 ứng viên có bio. Chỉ trong thử nghiệm này, hồ sơ thuộc hai nhóm mục tiêu `aligned` và `open` được đổi chỗ với nhau nếu có cùng trạng thái tương thích ngược. Khi gọi API thất bại, phép chấm tính thứ tự E5 của lượt đó. Báo cáo lưu ở `.local-run/matching-gemini/report-inventory-*.json`.
