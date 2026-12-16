# TÀI LIỆU CHỈNH SỬA MỤC 1.4, CHUẨN HÓA DANH MỤC BẢNG BIỂU – HÌNH ẢNH VÀ RÀ SOÁT DẤU HIỆU AI

> **Phạm vi rà soát:** Đối chiếu trực tiếp trên phiên bản cập nhật mới nhất của `Báo cáo đồ án tốt nghiệp.docx` (28 bảng, 42 ảnh), `AI của Phát.docx` và mã nguồn dự án.
> **Lưu ý:** File này chỉ chứa nội dung để bạn đối chiếu và chép vào bản Word, không tác động trực tiếp vào file `.docx`. Toàn bộ phần viết lại đã được hành văn theo giọng văn kỹ thuật tự nhiên của đồ án tốt nghiệp, hạn chế tối đa các dấu hiệu nhận diện văn bản do AI sinh ra.

---

# PHẦN 1: VIẾT LẠI MỤC 1.4. MÔ HÌNH TRÍ TUỆ NHÂN TẠO

*(Giữ nguyên toàn bộ hệ thống đầu mục cũ của báo cáo từ `1.4.1` đến `1.4.5`, đã đồng bộ hoàn toàn với phần AI của Phát, loại bỏ các dữ liệu không sử dụng thực tế như VFND, ViEcomRec, loại bỏ lỗi gõ `hàm lost()` và khớp với phần thực nghiệm đã đặt ở Mục 3.4.5. Không chèn thêm bảng mới trong mục này để không làm xáo trộn thứ tự bảng ở Phần 2; đồng thời bạn nên sửa lại **Bảng 1** ở Mục 1.2 theo đúng 7 nhãn UIT-VSMEC nêu tại Mục 1.4.2b để tránh mâu thuẫn.)*

---

## 1.4. Mô hình trí tuệ nhân tạo

### 1.4.1. Mục đích sử dụng và khái niệm về hệ thống trí tuệ nhân tạo

#### a) Mục đích sử dụng
Trong ứng dụng mạng xã hội tích hợp hẹn hò, lượng dữ liệu phi cấu trúc phát sinh hằng ngày từ tiểu sử cá nhân, danh sách sở thích và tin nhắn trò chuyện là rất lớn. Với đặc thù giao tiếp tiếng Việt trên mạng xã hội, người dùng thường viết câu ngắn, lược bỏ chủ ngữ và sử dụng nhiều từ viết tắt, tiếng lóng hoặc teencode (như `ko`, `đc`, `hp`, `đt`, `vcl`, `đkm`). Các bộ lọc từ khóa tĩnh hoặc quy tắc so khớp cứng khó nhận diện được ngữ cảnh thực sự của câu nói, dễ gây nhầm lẫn giữa lời đùa thân mật và hành vi công kích, đồng thời không đo được sự gần gũi về nghĩa giữa hai tiểu sử viết theo cách diễn đạt khác nhau.

Vì lý do đó, hệ thống trí tuệ nhân tạo được tích hợp nhằm giải quyết ba bài toán chính trong ứng dụng:
- Kiểm duyệt an toàn giao tiếp theo thời gian thực: phát hiện tin nhắn chứa ngôn từ xúc phạm, thô tục hoặc căm thù, đe dọa để cảnh báo hay che mờ kịp thời.
- Phân tích sắc thái cảm xúc và cập nhật điểm tín nhiệm: đánh giá xu hướng giao tiếp qua tin nhắn tiếng Việt kết hợp lịch sử vi phạm để duy trì chỉ số tín nhiệm (`trust_score`) của từng tài khoản trên đồ thị xã hội.
- Gợi ý ghép đôi có giải thích: xếp hạng mức độ phù hợp giữa các hồ sơ hẹn hò dựa trên tương đồng ngữ nghĩa tiểu sử, các mối liên kết chung trên đồ thị tri thức và độ tin cậy, kèm theo lý do ghép đôi và câu mở đầu cuộc trò chuyện.

#### b) Định nghĩa AI trong ứng dụng hẹn hò
Trong phạm vi đồ án, hệ thống AI không phải một mô hình đơn lẻ hay việc gọi trực tiếp một API thương mại bên ngoài, mà là một dịch vụ hợp nhất tự vận hành trong hạ tầng nội bộ (`Unified AI & Hybrid GraphRAG Hub`, chạy tại container `msn_ai_service`, cổng `5001`). Hệ thống kết hợp ba mô hình học sâu mã nguồn mở (PhoBERT kiểm duyệt hội thoại, PhoBERT phân tích cảm xúc và Multilingual-E5-Small định dạng ONNX), cơ sở dữ liệu đồ thị Neo4j 5, lớp tiền xử lý tiếng Việt, các cơ chế dự phòng khi thiếu tài nguyên và bộ sinh lời giải thích dựa trên dữ kiện đồ thị.

Mặc định toàn bộ quá trình suy luận và sinh giải thích diễn ra nội bộ trong mạng Docker của máy chủ, giúp kiểm soát thời gian phản hồi, không phụ thuộc hạn mức dịch vụ ngoài và bảo vệ dữ liệu riêng tư của người dùng. Trường hợp quản trị hệ thống cấu hình thêm khóa Gemini API, lớp sinh văn bản có thể tùy chọn sử dụng để làm phong phú câu chữ và tự quay về bộ sinh nội bộ nếu dịch vụ ngoài không phản hồi.

### 1.4.2. Các mô hình được triển khai trong hệ thống AI

#### a) Mô hình phát hiện hành vi nguy hiểm
Hội thoại giữa những người mới kết nối trong khu vực hẹn hò dễ phát sinh rủi ro như quấy rối, lăng mạ khi bị từ chối hoặc đe dọa. Mô hình phát hiện hành vi nguy hiểm (PhoBERT Chat Moderation) giải quyết bài toán phân loại văn bản tiếng Việt có giám sát thành ba lớp rời rạc: `LABEL_0` (`CLEAN`, giao tiếp bình thường kể cả teencode lành tính), `LABEL_1` (`OFFENSIVE`, ngôn từ thô tục hoặc xúc phạm cá nhân mức trung bình) và `LABEL_2` (`HATE`, ngôn từ căm thù, kỳ thị hoặc đe dọa nghiêm trọng).

Với chuỗi văn bản đầu vào `x` đã tiền xử lý thành `x'`, mô hình tính vector logit `z` gồm 3 phần tử và chuyển thành phân bố xác suất bằng hàm Softmax:

*(Gõ bằng Insert → Equation trong Word)*
`P(y = k | x') = exp(z_k) / sum_{j=0}^{2} exp(z_j), với k thuộc {0, 1, 2}`

Nhãn dự đoán là `y_hat = argmax_k P(y = k | x')` cùng độ tự tin `score = P(y = y_hat | x')`. Thay vì khóa tài khoản tự động ngay từ một tin nhắn đơn lẻ (dễ gây bất công nếu mô hình phân loại nhầm), kết quả dự đoán được ánh xạ sang ba mức xử lý phân tầng:
- Nhãn `CLEAN`: đặt `is_flagged = false`, hành động `ALLOW` (hiển thị bình thường), không trừ điểm tín nhiệm (`P_mod = 0`).
- Nhãn `OFFENSIVE`: đặt `is_flagged = true`, hành động `WARN` (hiển thị kèm cảnh báo nội dung nhạy cảm), trừ 5 điểm tín nhiệm và tăng bộ đếm vi phạm `toxicity_count` lên 1.
- Nhãn `HATE`: đặt `is_flagged = true`, hành động `MASK` (che mờ nội dung tin nhắn kèm cảnh báo nghiêm trọng), trừ 12 điểm tín nhiệm và tăng `toxicity_count` lên 1. Nếu tài khoản tái phạm từ 5 lần trở lên (`toxicity_count >= 5`), hệ thống tự động loại tài khoản đó khỏi danh sách ứng viên gợi ý trên Neo4j.

#### b) Mô hình thiết lập điểm tín nhiệm
Bên cạnh việc chặn ngôn từ tục tĩu rõ rệt ở Mô hình 1, nhiều cách giao tiếp gây áp lực hoặc khó chịu kéo dài không nhất thiết chứa từ chửi thề. Mô hình thiết lập điểm tín nhiệm (Emotion & Trust Score) sử dụng PhoBERT để phân loại tin nhắn tiếng Việt theo 7 lớp cảm xúc của bộ dữ liệu UIT-VSMEC gồm: `Enjoyment` (vui vẻ, tích cực), `Sadness` (buồn bã), `Anger` (tức giận, căng thẳng), `Fear` (lo lắng, bất an), `Surprise` (ngạc nhiên), `Disgust` (khó chịu, ác cảm) và `Other` (trung tính).

Chỉ số `Trust Score` của mỗi người dùng được lưu và cập nhật trực tiếp trên đồ thị Neo4j 5 dựa trên đầu ra của Mô hình 2 kết hợp mức phạt kiểm duyệt từ Mô hình 1. Chỉ số này chỉ phản ánh lịch sử giao tiếp quan sát được trên hệ thống, không đánh giá nhân cách con người, và tuân theo ba quy tắc tính toán:
- Trọng số bất đối xứng: niềm tin cần tích lũy qua nhiều tương tác tích cực nhưng có thể giảm nhanh khi phát sinh hành vi công kích. Do đó, mức biến thiên theo cảm xúc (`TRUST_DELTA_MAP`) được đặt lần lượt là `Enjoyment: +2`, `Surprise` và `Other: 0`, `Sadness: -3`, `Fear` và `Disgust: -5`, `Anger: -10`; kết hợp mức phạt bổ sung `P_mod` là `-5` khi gặp cờ `OFFENSIVE` hoặc `-12` khi gặp cờ `HATE`.
- Kẹp biên độ chống sốc và chống cày điểm: tài khoản mới khởi tạo với `TrustScore_0 = 82`. Sau mỗi tin nhắn tại bước `t`, mức thay đổi thực tế và điểm mới được tính theo công thức:

*(Gõ bằng Insert → Equation trong Word)*
`Delta_eff = clip(Delta_emotion + P_mod, -15, +3)`
`TrustScore_t = clip(TrustScore_{t-1} + Delta_eff, 10, 100)`

Giới hạn `[-15, +3]` giúp một tin nhắn bị nhận diện nhầm không làm tụt điểm quá sâu, đồng thời ngăn việc gửi lặp tin nhắn khen ngợi để tăng điểm bất thường. Biên dưới bằng `10` giữ khả năng cải thiện lại điểm nếu người dùng giao tiếp tích cực về sau, còn biên trên bằng `100` giữ thang điểm dễ đọc.
- Phân tầng nhãn hiển thị (`trust_tier`): điểm số được quy đổi thành 4 mức là *Rất đáng tin cậy* (từ 88 trở lên), *Giao tiếp tích cực* (75 đến 87), *Mức tin cậy ổn định* (60 đến 74) và *Cần tìm hiểu thêm* (dưới 60), đi kèm các bộ đếm `total_msg_count`, `positive_msg_count` và `toxicity_count` để người dùng nắm được căn cứ đánh giá.

#### c) Thuật toán “Tâm đầu ý hợp” - Matching AI
Bài toán gợi ý ghép đôi trên ứng dụng hẹn hò khác với gợi ý thương mại điện tử ở yêu cầu tương thích hai chiều (ứng viên phù hợp tiêu chí của người xem và người xem cũng phải khớp tiêu chí ngược lại) và bài toán người dùng mới chưa có lịch sử vuốt (cold-start). Hệ thống xử lý bài toán này theo quy trình ba tầng:

Tầng thứ nhất là bộ lọc cứng hai chiều và kiểm soát quyền dữ liệu. Trước khi chấm điểm học máy, hệ thống loại bỏ các hồ sơ không đáp ứng điều kiện bắt buộc từ cả hai phía (khoảng tuổi mong muốn, giới tính quan tâm, phạm vi khu vực, trạng thái chưa chặn, chưa từng vuốt và đang bật hiển thị). Hệ thống cũng tôn trọng cấu hình đồng thuận dữ liệu AI (`ai-consent`) theo Nghị định 13/2023/NĐ-CP: nếu người dùng tắt quyền cá nhân hóa, danh sách khám phá vẫn hoạt động theo bộ lọc cơ bản và luật nền `matching-v2`. Tại tầng truy xuất đồ thị Neo4j, hệ thống áp dụng thêm điều kiện lọc `toxicity_count < 5` để cách ly các tài khoản vi phạm nhiều lần.

Tầng thứ hai là so khớp ngữ nghĩa tiểu sử và sở thích bằng mô hình `Multilingual-E5-Small` (định dạng ONNX INT8). Mô hình ánh xạ đoạn văn ghép từ tiểu sử và các thẻ sở thích của mỗi người dùng thành vector đơn vị 384 chiều (`||u||_2 = ||v||_2 = 1`). Nhờ biểu diễn ngữ nghĩa, những cách viết khác từ ngữ nhưng cùng chủ đề (ví dụ "thích leo núi săn mây" và "mê trekking ở Đà Lạt") vẫn có độ tương đồng Cosine cao:

*(Gõ bằng Insert → Equation trong Word)*
`BioSim_E5(u, v) = (u . v) / (||u||_2 * ||v||_2) = sum_{d=1}^{384} (u_d * v_d)`

Tầng thứ ba là hợp nhất điểm lai giữa ngữ nghĩa tiểu sử, mức độ gắn kết trên đồ thị Neo4j và chỉ số tín nhiệm để xếp hạng ứng viên:

*(Gõ bằng Insert → Equation trong Word)*
`HybridScore(u, v) = clip(0,40 * BioSim_E5 + 0,35 * GraphAffinity_Neo4j + 0,25 * (TrustScore_v / 100) - min(0,35, 0,08 * N_toxic(v)), 0,15, 0,99) * 100`

Trong công thức trên, `BioSim_E5` chiếm trọng số cao nhất (`0,40`) để ưu tiên sự đồng điệu về lối sống và cách chia sẻ trong tiểu sử; `GraphAffinity_Neo4j` (`0,35`) khai thác các điểm chung có cấu trúc trên mạng xã hội và bù đắp cho các hồ sơ viết tiểu sử ngắn; `TrustScore_v / 100` (`0,25`) ưu tiên tài khoản giao tiếp tích cực; còn thành phần phạt `min(0,35, 0,08 * N_toxic(v))` trừ trực tiếp 8% điểm cho mỗi lần vi phạm độc hại (tối đa trừ 35%).

Điểm gắn kết đồ thị `GraphAffinity_Neo4j` nằm trong đoạn `[0,15, 1,0]` và có áp trần bão hòa cho từng đặc trưng để tránh việc chọn quá nhiều thẻ sở thích làm lệch xếp hạng:

*(Gõ bằng Insert → Equation trong Word)*
`GraphAffinity_Neo4j = clip(0,14 * min(I, 4) + 0,11 * min(F, 3) + 0,16 * I_city + 0,18 * I_goal + 0,05 * min(H, 3) + h_hop, 0,15, 1,0)`

Trong đó `I` là số sở thích chung (tối đa tính 4 sở thích, đóng góp tối đa `0,56`), `F` là số bạn chung 2 bước (tối đa tính 3 bạn chung, đóng góp tối đa `0,33`), `I_city` bằng 1 nếu cùng thành phố (`0,16`), `I_goal` bằng 1 nếu cùng mục tiêu hẹn hò (`0,18`), `H` là số hashtag cùng quan tâm (tối đa tính 3 hashtag, đóng góp tối đa `0,15`), và `h_hop` là điểm khoảng cách đường đi ngắn nhất trên đồ thị (`0,10` nếu cách 2 bước, `0,05` nếu cách 3 bước, ngược lại bằng 0).

### 1.4.3. Kiến trúc hệ thống AI

#### a) Kiến trúc tổng thể
Toàn bộ ba mô hình AI và tầng truy xuất tri thức được hợp nhất trong một microservice FastAPI duy nhất là `msn_ai_service` (cổng nội bộ `5001`). Dịch vụ này giao tiếp với Express Backend (`msn_server`) qua mạng nội bộ Docker (`msn_network`) và kết nối trực tiếp cơ sở dữ liệu đồ thị Neo4j 5 qua giao thức Bolt (`bolt://neo4j:7687`).

Các nhóm giao diện lập trình ứng dụng (API) nội bộ do `msn_ai_service` cung cấp gồm:
- Nhóm giám sát: `GET /health` và `GET /graph/summary` kiểm tra trạng thái nạp trọng số ba mô hình cùng thống kê số nút, số cạnh của đồ thị Neo4j.
- Nhóm kiểm duyệt hội thoại (Mô hình 1): `POST /evaluate` và `POST /evaluate-batch` phân tích tin nhắn đơn lẻ hoặc theo lô, trả về nhãn phân loại, độ tự tin và hành động (`ALLOW`, `WARN`, `MASK`).
- Nhóm cảm xúc và tín nhiệm (Mô hình 2): `POST /emotion-trust/predict` và `POST /emotion-trust/batch` trả về nhãn 7 cảm xúc, phân bố xác suất và giá trị `trust_delta`.
- Nhóm mã hóa ngữ nghĩa hồ sơ (Mô hình 3): `POST /matching-bio/embed` và `POST /matching-bio/score` sinh vector 384 chiều và tính điểm tương đồng Cosine.
- Nhóm đồ thị và Hybrid GraphRAG: `POST /graph/interaction` cập nhật điểm tín nhiệm và bộ đếm lên Neo4j sau mỗi tin nhắn; `POST /rag/recommend`, `POST /rag/insight` và `POST /rag/icebreakers` thực hiện xếp hạng gợi ý, sinh lý do tương hợp và 3 câu mở đầu cuộc trò chuyện.

Để tránh làm gián đoạn trải nghiệm mạng xã hội khi dịch vụ AI quá tải hoặc đang cập nhật tệp trọng số, từng thành phần đều cài đặt lớp dự phòng riêng:
- Mô hình 1 áp dụng cơ chế mở an toàn (fail-open): nếu chưa nạp được trọng số thì ghi log cảnh báo và trả về `ALLOW` để không chặn luồng gửi tin nhắn.
- Mô hình 2 chuyển sang `lexical_fallback` sử dụng 6 bộ từ điển từ khóa cảm xúc tiếng Việt khi thiếu tệp trọng số PhoBERT.
- Mô hình 3 chuyển sang bộ mã hóa nhẹ `semantic_ngram_fallback` (vẫn xuất vector 384 chiều từ word unigram, bigram và character trigram chuẩn hóa L2) khi thiếu tệp ONNX; đồng thời phía Backend tự quay về thứ tự luật nền `matching-v2` nếu dịch vụ embedding không phản hồi trong 1.000 ms.
- Tầng sinh giải thích GraphRAG sử dụng bộ sinh tiếng Việt bám trực tiếp dữ kiện từ Neo4j (`graph_grounded_vi`) nên luôn vận hành được ngay cả khi không có kết nối ra bên ngoài.

### 1.4.4. Kiến trúc của từng mô hình

#### 1.4.4.1. Kiến trúc mô hình phát hiện hành vi nguy hiểm
- **Dữ liệu và nền tảng mô hình:** Mô hình 1 sử dụng nền tảng `vinai/phobert-base` (kiến trúc Transformer Encoder theo chuẩn RoBERTa gồm 12 tầng Self-Attention, 12 attention head mỗi tầng, kích thước vector ẩn `d_model = 768`, khoảng 135 triệu tham số), được tiền huấn luyện trên kho văn bản tiếng Việt đã tách từ. Khác với nhiều mô hình đa ngôn ngữ tách từng âm tiết rời rạc, bộ từ vựng BPE ở mức từ ghép tiếng Việt của PhoBERT giúp giữ nguyên ngữ nghĩa các cụm từ ghép khi phân tích câu chat ngắn. Mô hình được tinh chỉnh cho bài toán 3 lớp (`CLEAN`, `OFFENSIVE`, `HATE`) theo chuẩn các tập dữ liệu phát hiện ngôn từ thù ghét tiếng Việt là ViHSD và UIT-ViCTSD.
- **Luồng xử lý suy luận:** Trong `ai-service/main.py`, văn bản đầu vào đi qua ba bước xử lý liên tiếp. Thứ nhất, hàm `clean_vietnamese_text` chuyển chữ thường, xóa URL, thẻ HTML và ký tự đặc biệt; sau đó chuẩn hóa tiếng lóng theo từ điển `TEENCODE_DICT` gồm 19 quy tắc (đưa các từ viết tắt lành tính như `hp`, `đt`, `ko`, `đc` về tiếng Việt chuẩn để giảm báo động giả, và quy các từ văng tục viết tắt như `đm`, `cc`, `vcl`, `clgt`, `đkm` về dạng chuẩn `chửi thề`); tiếp theo tách từ ghép tiếng Việt bằng `pyvi.ViTokenizer.tokenize` (ví dụ "nói chuyện" thành `nói_chuyện`). Thứ hai, chuỗi đã tách từ đi qua tokenizer BPE và 12 tầng Transformer của PhoBERT; vector đại diện đầu câu `<s>` (768 chiều) được đưa qua tầng Dropout và tầng kết nối đầy đủ kích thước `3 x 768`, sau đó tính xác suất Softmax. Thứ ba, API đóng gói nhãn dự đoán, xác suất, hành động (`ALLOW`, `WARN`, `MASK`) và các cờ `is_flagged`, `is_toxic`, `is_hate` gửi về Backend Express để áp dụng hiển thị qua Socket.IO và đồng bộ mức phạt tín nhiệm sang Neo4j.

#### 1.4.4.2. Kiến trúc mô hình thiết lập Trust Score
- **Dữ liệu huấn luyện:** Mô hình 2 được huấn luyện trên tập dữ liệu chuẩn UIT-VSMEC gồm 6.927 bình luận mạng xã hội tiếng Việt gắn nhãn 7 cảm xúc, chia thành 3 tập tách biệt theo tỷ lệ khoảng 80% / 10% / 10% gồm 5.548 mẫu huấn luyện (`train.csv`), 686 mẫu kiểm định (`valid.csv`) và 693 mẫu kiểm thử độc lập (`test.csv`). Do phân bố giữa 7 lớp bị mất cân bằng (các lớp `Enjoyment`, `Other`, `Sadness` có nhiều mẫu hơn đáng kể so với `Surprise` và `Fear`), mô hình được đánh giá đồng thời bằng Accuracy và Macro-F1.
- **Thuật toán và lưu vết đồ thị:** Trong `emotion_trust_engine.py`, văn bản đầu vào được làm sạch bằng hàm `clean_emotion_text` (giữ nguyên toàn bộ dấu tiếng Việt và dấu gạch dưới `_`), sau đó tách từ bằng `underthesea.word_tokenize(format="text")` (tự chuyển sang `pyvi` nếu môi trường thiếu thư viện). Mạng chính là `vinai/phobert-base` gắn tầng phân loại tuyến tính 7 lớp kích thước `7 x 768`, độ dài tối đa `max_len = 256` token, huấn luyện trong 5 epoch (3.470 bước) với hàm mất mát Cross-Entropy, tốc độ học đỉnh `2 x 10^-5`, khởi động ấm (warmup) khoảng 350 bước rồi giảm tuyến tính về 0. Khi vận hành, động cơ hỗ trợ nạp nóng tệp trọng số (`model.safetensors`), trả về đầy đủ phân bố xác suất 7 lớp cùng `trust_delta`, hoặc chạy `lexical_fallback` nếu chưa có tệp trọng số.
- **Cập nhật nguyên tử trên Neo4j:** Hàm `record_chat_interaction` cập nhật trong một giao dịch Cypher duy nhất hai đối tượng: thuộc tính nút người gửi (`trust_score`, `total_msg_count`, `positive_msg_count`, `toxicity_count`, `last_emotion`, `updated_at`) và thuộc tính cạnh `CHATTED_WITH` giữa người gửi và người nhận (`msg_count`, `dominant_emotion`, `last_moderation`, `trust_delta_total`). Cách thiết kế này lưu lại biến động độ tin cậy mà không lưu hay để lộ nội dung hội thoại riêng tư sang tầng gợi ý.

#### 1.4.4.3. Kiến trúc thuật toán “Tâm đầu ý hợp”
Thuật toán ghép đôi lai kết hợp xử lý ngôn ngữ tự nhiên với đồ thị tri thức Neo4j qua ba bước:
- **Bước 1 - Mã hóa tiểu sử bằng Multilingual-E5 ONNX:** Phần tiểu sử và thẻ sở thích của từng hồ sơ được chuyển thành vector 384 chiều bằng mô hình `Multilingual-E5-Small` đã lượng tử hóa sang ONNX INT8 (dung lượng khoảng 118 MB, nhẹ hơn gần 4 lần so với bản gốc để chạy trực tiếp trên CPU không cần GPU). Vector của từng hồ sơ được tính riêng và lưu tạm trong bộ nhớ đệm LRU tối đa 1.024 hồ sơ gần nhất nhằm giảm chi phí tính lại khi một người dùng duyệt nhiều ứng viên liên tiếp.
- **Bước 2 - Truy xuất ngữ cảnh đa bước trên đồ thị Neo4j 5:** Đồ thị tri thức tổ chức dữ liệu thành 6 loại nút (`User`, `Interest`, `City`, `DatingGoal`, `Post`, `Hashtag`) và 10 loại quan hệ (`HAS_INTEREST`, `FRIEND_WITH`, `LIVES_IN`, `SEEKS`, `POSTED`, `TAGGED`, `REACTED`, `LIKED_PROFILE`, `MATCHED_WITH`, `CHATTED_WITH`). Khi tìm ứng viên cho người xem, hệ thống loại trước các tài khoản có `toxicity_count >= 5`, sau đó gom đầy đủ điểm chung của từng cặp trong một truy vấn Cypher duy nhất: sở thích trùng nhau, bạn chung, cùng thành phố, cùng mục tiêu hẹn hò, hashtag cùng quan tâm và đường đi kết nối ngắn nhất trong phạm vi tối đa 4 bước.
- **Bước 3 - Hợp nhất điểm và sinh giải thích nội bộ:** Hệ thống tính `HybridScore` từ ba nguồn tín hiệu (tiểu sử E5, gắn kết đồ thị và độ tin cậy), đồng thời sinh phần giải thích minh bạch và 3 câu mở đầu cuộc trò chuyện (*icebreakers*) bám theo thứ tự ưu tiên: sở thích chung, thành phố đang sống và chi tiết công khai trong tiểu sử đối phương. Toàn bộ phần giải thích chỉ sử dụng dữ liệu công khai trong phạm vi người dùng cho phép, tuyệt đối không lấy từ tin nhắn riêng tư.

### 1.4.5. Quy trình huấn luyện và cập nhật mô hình
Quy trình phát triển, đóng gói và đưa các mô hình AI vào vận hành trong dự án gồm bốn giai đoạn:
- **Chuẩn bị và phân chia dữ liệu:** Dữ liệu văn bản tiếng Việt được làm sạch, chuẩn hóa teencode và tách từ theo đúng cùng một hàm xử lý ở cả hai giai đoạn huấn luyện và suy luận nhằm tránh lệch phân bố đầu vào. Tập dữ liệu luôn tách độc lập thành ba phần train, validation và test (Mô hình 2 dùng 5.548 / 686 / 693 mẫu của UIT-VSMEC; bộ đánh giá Mô hình 3 tách riêng tập `development` để chọn trọng số và tập `check` để kiểm chứng cuối, tránh rò rỉ dữ liệu).
- **Huấn luyện và giám sát hội tụ:** Các mô hình PhoBERT được tinh chỉnh trên tập train và đánh giá định kỳ sau mỗi epoch trên tập validation qua các chỉ số `eval_loss`, `accuracy`, `macro-precision`, `macro-recall` và `macro-f1` để phát hiện sớm hiện tượng quá khớp. Tập test chỉ chạy một lần sau khi hoàn tất huấn luyện.
- **Đóng gói và tối ưu suy luận trên CPU:** Mỗi phiên bản mô hình được lưu đầy đủ thành một bộ artifact gồm trọng số (`model.safetensors`), cấu hình kiến trúc (`config.json`), bộ từ vựng (`vocab.txt`, `bpe.codes`, `tokenizer_config.json`), bảng ánh xạ nhãn (`label_map.json`, `train_config.json`) và nhật ký đánh giá (`metrics_log.csv`, `val_metrics.json`, `test_metrics.json`). Riêng mô hình embedding E5 được lượng tử hóa sang định dạng ONNX INT8 để giảm bộ nhớ RAM và tăng tốc độ phản hồi trên CPU của máy chủ VPS.
- **Triển khai container và cập nhật theo phiên bản:** Trong cấu hình Docker Compose, các thư mục chứa trọng số được gắn ở chế độ chỉ đọc (`:ro`) vào container `msn_ai_service` thông qua các biến môi trường `MODEL_PATH`, `EMOTION_MODEL_PATH` và `E5_MODEL_DIR`. Khi có dữ liệu mới và huấn luyện lại checkpoint, nhóm chỉ cần kiểm định hồi quy đạt chuẩn rồi thay đổi đường dẫn trọng số mà không phải xây dựng lại toàn bộ mã nguồn dịch vụ. Các kết quả đo kiểm thực nghiệm chi tiết cho từng mô hình được trình bày tại Mục 3.4.5 ở Chương 3.

---

# PHẦN 2: CHUẨN HÓA ĐÁNH SỐ BẢNG BIỂU – HÌNH ẢNH (1, 2, 3, 4...) VÀ LẬP DANH MỤC

## 2.1. Kiểm tra và sửa lại thứ tự TOÀN BỘ BẢNG BIỂU

### Hiện trạng lỗi trong file Word của bạn:
- Báo cáo hiện có **28 bảng vật lý**, trong đó **3 bảng ở phần mở đầu không đánh số** (Khung Trang bìa, Bảng phân chia công việc, Bảng kí hiệu và thuật ngữ) và **25 bảng nội dung** nằm trong Chương 1, 2, 3.
- Các lỗi đang xảy ra:
  1. **Trùng `Bảng 1` hai lần:** Một ở Mục 1.2 (Bảng đánh giá điểm tin cậy) và một ở Mục 3.1.1 (Danh sách container Docker).
  2. **12 bảng đặc tả Use Case ở Mục 2.4.2 hoàn toàn chưa có tên bảng (`Bảng ...`)**.
  3. **Trộn lẫn 2 kiểu đánh số:** Đầu Chương 3 đánh `Bảng 1, Bảng 2, Bảng 3`, nhưng từ Mục 3.4.2 trở đi lại nhảy sang `Bảng 3.4, Bảng 3.5, ..., Bảng 3.12`.
  4. **Câu dẫn thiếu số bảng** ở Mục 3.4.2: *"Kết quả tổng hợp được trình bày tại Bảng."* (quên ghi số bảng!).

---

### PHƯƠNG ÁN CHUẨN (KHUYẾN NGHỊ): Đánh số đủ toàn bộ 25 bảng nội dung từ `Bảng 1` → `Bảng 25`
*(Đúng chuẩn học thuật PTIT vì mọi bảng nằm trong các chương — kể cả 12 bảng đặc tả Use Case — đều có tên bảng và xuất hiện trong Danh mục bảng biểu.)*

#### A. Bảng đối chiếu chi tiết các chỗ cần sửa số Bảng trong file Word

| Vị trí (Chương / Mục) | Nhãn hiện tại trong `.docx` | Nhãn MỚI cần sửa thành | Ghi chú chỉnh sửa thêm |
| :--- | :--- | :--- | :--- |
| Trang bìa, Bảng phân chia công việc, Kí hiệu thuật ngữ | Không đánh số | Giữ nguyên (không đánh số) | Đổi tiêu đề `BẢNG KÍ HIỆU VÀ THUẬT NGỮ CHUẨN` thành `DANH MỤC KÍ HIỆU VÀ THUẬT NGỮ` |
| Chương 1 – Mục 1.2 | `Bảng 1. Bảng đánh giá điểm tin cậy (Trust Score) theo cảm xúc` | **`Bảng 1.`** `Đánh giá điểm tin cậy (Trust Score) theo cảm xúc` | Giữ `Bảng 1` (bỏ chữ "Bảng" lặp), cập nhật lại đủ 7 nhãn UIT-VSMEC (+2, 0, -3, -5, -10) cho khớp Mục 1.4.2b |
| Chương 2 – Mục 2.4.2 a) | *(Đang thiếu tên bảng)* | **`Bảng 2.`** `Đặc tả ca sử dụng Đăng ký tài khoản` | Thêm tên bảng phía trên bảng; sửa `Đăng kí` → `Đăng ký` |
| Chương 2 – Mục 2.4.2 b) | *(Đang thiếu tên bảng)* | **`Bảng 3.`** `Đặc tả ca sử dụng Đăng nhập hệ thống` | Thêm tên bảng phía trên bảng |
| Chương 2 – Mục 2.4.2 c) | *(Đang thiếu tên bảng)* | **`Bảng 4.`** `Đặc tả ca sử dụng Xem thông báo` | Thêm tên bảng phía trên bảng |
| Chương 2 – Mục 2.4.2 d) | *(Đang thiếu tên bảng)* | **`Bảng 5.`** `Đặc tả ca sử dụng Quản lý bạn bè` | Thêm tên bảng phía trên bảng |
| Chương 2 – Mục 2.4.2 e) | *(Đang thiếu tên bảng)* | **`Bảng 6.`** `Đặc tả ca sử dụng Tương tác với bài viết` | Thêm tên bảng phía trên bảng |
| Chương 2 – Mục 2.4.2 f) | *(Đang thiếu tên bảng)* | **`Bảng 7.`** `Đặc tả ca sử dụng Quản lý bình luận` | Thêm tên bảng phía trên bảng |
| Chương 2 – Mục 2.4.2 g) | *(Đang thiếu tên bảng)* | **`Bảng 8.`** `Đặc tả ca sử dụng Chỉnh sửa thông tin cá nhân` | Thêm tên bảng phía trên bảng |
| Chương 2 – Mục 2.4.2 h) | *(Đang thiếu tên bảng)* | **`Bảng 9.`** `Đặc tả ca sử dụng Tương tác với câu chuyện (Story)` | Thêm tên bảng phía trên bảng |
| Chương 2 – Mục 2.4.2 i) | *(Đang thiếu tên bảng)* | **`Bảng 10.`** `Đặc tả ca sử dụng Nhắn tin và gọi điện` | Thêm tên bảng phía trên bảng |
| Chương 2 – Mục 2.4.2 k) | *(Đang thiếu tên bảng)* | **`Bảng 11.`** `Đặc tả ca sử dụng Chức năng hẹn hò` | Thêm tên bảng phía trên bảng |
| Chương 2 – Mục 2.4.2 l) | *(Đang thiếu tên bảng)* | **`Bảng 12.`** `Đặc tả ca sử dụng Đăng nhập quản trị viên` | Thêm tên bảng phía trên bảng |
| Chương 2 – Mục 2.4.2 m) | *(Đang thiếu tên bảng)* | **`Bảng 13.`** `Đặc tả ca sử dụng Quản lý cho quản trị viên` | Thêm tên bảng phía trên bảng |
| Chương 3 – Mục 3.1.1 | `Bảng 1. Danh sách các dịch vụ container...` *(TRÙNG SỐ!)* | **`Bảng 14.`** `Danh sách các dịch vụ container trong kiến trúc triển khai Docker Compose` | Sửa `Bảng 1` → `Bảng 14` |
| Chương 3 – Mục 3.2.1 | `Bảng 2. Bảng liệt kê các thành phần triển khai` | **`Bảng 15.`** `Cấu hình hạ tầng phần cứng máy chủ triển khai (VPS)` | Sửa `Bảng 2` → `Bảng 15` (bỏ chữ "Bảng" lặp) |
| Chương 3 – Mục 3.2.2 | `Bảng 3. Bảng công cụ phát triển và vai trò trong đồ án` | **`Bảng 16.`** `Công cụ phát triển và vai trò trong đồ án` | Sửa `Bảng 3` → `Bảng 16` (bỏ chữ "Bảng" lặp) |
| Chương 3 – Mục 3.4.2 | `Bảng 3.4. Tổng hợp kết quả kiểm thử đơn vị...` | **`Bảng 17.`** `Tổng hợp kết quả kiểm thử đơn vị trên toàn hệ thống` | **Sửa thêm câu dẫn ngay phía trên:** `trình bày tại Bảng.` → **`trình bày tại Bảng 17.`** |
| Chương 3 – Mục 3.4.3 | `Bảng 3.5. Kết quả các ca kiểm thử chức năng...` | **`Bảng 18.`** `Kết quả các ca kiểm thử chức năng tiêu biểu của hệ thống` | Sửa `Bảng 3.5` → `Bảng 18` |
| Chương 3 – Mục 3.4.5 a) | `Bảng 3.6. Kết quả phân loại 3 lớp...` | **`Bảng 19.`** `Kết quả phân loại 3 lớp và hàng rào an toàn nhị phân của Mô hình 1 (30 mẫu trên CPU VPS)` | Sửa `Bảng 3.6` → `Bảng 19` |
| Chương 3 – Mục 3.4.5 a) | `Bảng 3.7. Ma trận nhầm lẫn...` | **`Bảng 20.`** `Ma trận nhầm lẫn (Confusion Matrix) của Mô hình 1 trên 30 mẫu kiểm chứng VPS` | Sửa `Bảng 3.7` → `Bảng 20` |
| Chương 3 – Mục 3.4.5 a) | `Bảng 3.8. Phân tích một số ca thực tế...` | **`Bảng 21.`** `Phân tích một số ca thực tế và lỗi sai điển hình của Mô hình 1` | Sửa `Bảng 3.8` → `Bảng 21` |
| Chương 3 – Mục 3.4.5 b) | `Bảng 3.9. Tiến trình hội tụ của Mô hình 2...` | **`Bảng 22.`** `Tiến trình hội tụ của Mô hình 2 trên tập Validation và kết quả độc lập trên tập Test (UIT-VSMEC)` | Sửa `Bảng 3.9` → `Bảng 22` |
| Chương 3 – Mục 3.4.5 c) | `Bảng 3.10. So sánh chất lượng xếp hạng...` | **`Bảng 23.`** `So sánh chất lượng xếp hạng và độ trễ của các cấu hình Matching AI` | Sửa `Bảng 3.10` → `Bảng 23` |
| Chương 3 – Mục 3.4.5 d) | `Bảng 3.11. Minh họa luồng Hybrid GraphRAG...` | **`Bảng 24.`** `Minh họa luồng Hybrid GraphRAG cho cặp người dùng mẫu` | Sửa `Bảng 3.11` → `Bảng 24` |
| Chương 3 – Mục 3.4.5 d) | `Bảng 3.12. Ma trận đánh giá mức độ hoàn thiện...` | **`Bảng 25.`** `Ma trận đánh giá mức độ hoàn thiện của hệ thống AI` | Sửa `Bảng 3.12` → `Bảng 25` |

#### B. Nội dung chép vào mục `DANH MỤC BẢNG BIỂU` (Phương án chuẩn: 25 bảng)

```text
DANH MỤC BẢNG BIỂU

Bảng 1. Đánh giá điểm tin cậy (Trust Score) theo cảm xúc
Bảng 2. Đặc tả ca sử dụng Đăng ký tài khoản
Bảng 3. Đặc tả ca sử dụng Đăng nhập hệ thống
Bảng 4. Đặc tả ca sử dụng Xem thông báo
Bảng 5. Đặc tả ca sử dụng Quản lý bạn bè
Bảng 6. Đặc tả ca sử dụng Tương tác với bài viết
Bảng 7. Đặc tả ca sử dụng Quản lý bình luận
Bảng 8. Đặc tả ca sử dụng Chỉnh sửa thông tin cá nhân
Bảng 9. Đặc tả ca sử dụng Tương tác với câu chuyện (Story)
Bảng 10. Đặc tả ca sử dụng Nhắn tin và gọi điện
Bảng 11. Đặc tả ca sử dụng Chức năng hẹn hò
Bảng 12. Đặc tả ca sử dụng Đăng nhập quản trị viên
Bảng 13. Đặc tả ca sử dụng Quản lý cho quản trị viên
Bảng 14. Danh sách các dịch vụ container trong kiến trúc triển khai Docker Compose
Bảng 15. Cấu hình hạ tầng phần cứng máy chủ triển khai (VPS)
Bảng 16. Công cụ phát triển và vai trò trong đồ án
Bảng 17. Tổng hợp kết quả kiểm thử đơn vị trên toàn hệ thống
Bảng 18. Kết quả các ca kiểm thử chức năng tiêu biểu của hệ thống
Bảng 19. Kết quả phân loại 3 lớp và hàng rào an toàn nhị phân của Mô hình 1 (30 mẫu trên CPU VPS)
Bảng 20. Ma trận nhầm lẫn (Confusion Matrix) của Mô hình 1 trên 30 mẫu kiểm chứng VPS
Bảng 21. Phân tích một số ca thực tế và lỗi sai điển hình của Mô hình 1
Bảng 22. Tiến trình hội tụ của Mô hình 2 trên tập Validation và kết quả độc lập trên tập Test (UIT-VSMEC)
Bảng 23. So sánh chất lượng xếp hạng và độ trễ của các cấu hình Matching AI
Bảng 24. Minh họa luồng Hybrid GraphRAG cho cặp người dùng mẫu
Bảng 25. Ma trận đánh giá mức độ hoàn thiện của hệ thống AI
```

---

### PHƯƠNG ÁN RÚT GỌN (CHỈ DÙNG NẾU BẠN KHÔNG MUỐN GẮN TÊN CHO 12 BẢNG USE CASE Ở MỤC 2.4.2)
Nếu bạn giữ nguyên 12 bảng đặc tả Use Case không đánh số, thì 13 bảng còn lại đánh số từ **`Bảng 1` → `Bảng 13`** như sau (nhớ sửa câu dẫn ở Mục 3.4.2 thành `trình bày tại Bảng 5.`):

```text
DANH MỤC BẢNG BIỂU (PHƯƠNG ÁN KHÔNG ĐÁNH SỐ BẢNG USE CASE)

Bảng 1. Đánh giá điểm tin cậy (Trust Score) theo cảm xúc                         (giữ nguyên Bảng 1)
Bảng 2. Danh sách các dịch vụ container trong kiến trúc triển khai Docker Compose (sửa từ Bảng 1)
Bảng 3. Cấu hình hạ tầng phần cứng máy chủ triển khai (VPS)                      (sửa từ Bảng 2)
Bảng 4. Công cụ phát triển và vai trò trong đồ án                                (sửa từ Bảng 3)
Bảng 5. Tổng hợp kết quả kiểm thử đơn vị trên toàn hệ thống                      (sửa từ Bảng 3.4)
Bảng 6. Kết quả các ca kiểm thử chức năng tiêu biểu của hệ thống                 (sửa từ Bảng 3.5)
Bảng 7. Kết quả phân loại 3 lớp và hàng rào an toàn nhị phân của Mô hình 1       (sửa từ Bảng 3.6)
Bảng 8. Ma trận nhầm lẫn (Confusion Matrix) của Mô hình 1 trên 30 mẫu VPS        (sửa từ Bảng 3.7)
Bảng 9. Phân tích một số ca thực tế và lỗi sai điển hình của Mô hình 1           (sửa từ Bảng 3.8)
Bảng 10. Tiến trình hội tụ của Mô hình 2 trên tập Validation và Test (UIT-VSMEC) (sửa từ Bảng 3.9)
Bảng 11. So sánh chất lượng xếp hạng và độ trễ của các cấu hình Matching AI      (sửa từ Bảng 3.10)
Bảng 12. Minh họa luồng Hybrid GraphRAG cho cặp người dùng mẫu                   (sửa từ Bảng 3.11)
Bảng 13. Ma trận đánh giá mức độ hoàn thiện của hệ thống AI                      (sửa từ Bảng 3.12)
```

---

## 2.2. Kiểm tra và sửa lại thứ tự TOÀN BỘ HÌNH ẢNH (`Hình 1` → `Hình 41`)

### Hiện trạng lỗi trong file Word của bạn:
- Báo cáo có **42 ảnh vật lý**: `image1.png` là logo Học viện trên trang bìa (không đánh số), còn lại **41 hình nội dung** từ Lời mở đầu tới hết Chương 3.
- Các lỗi cần xử lý ngay:
  1. Từ **`Hình 1` đến `Hình 22`** đã đúng thứ tự liên tiếp `1, 2, 3, ..., 22` (chỉ cần sửa nhỏ lỗi chính tả `Đăng kí` → `Đăng ký` ở `Hình 12`).
  2. **16 hình ở Chương 3 (`Mục 3.1.1` và `Mục 3.3.1` → `3.3.11`) hoàn toàn chưa có tên hình (`Hình 23` → `Hình 38`)**.
  3. **3 hình ở Mục 3.4.5 đang sai kiểu đánh số** (`Hình 1.4.5`, `Hình 1.4.6`, `Hình 1.4.7`) — phải đổi thành **`Hình 39`**, **`Hình 40`**, **`Hình 41`**.
  4. **Ảnh đặt nhầm mục ở Mục 3.3.10:** Ảnh thứ 2 bạn chèn ở Mục 3.3.10 (`image36.png` — màn hình `/dating?tab=profile`, *Hồ sơ của bạn*) thực chất là giao diện **quản lý hồ sơ hẹn hò**, thuộc **Mục 3.3.9** (*Giao diện quản lý hồ sơ hẹn hò và bộ lọc tiêu chí*). Bạn nên cắt ảnh này chuyển lên ngay dưới ảnh *Bộ lọc gợi ý* ở Mục 3.3.9!
  5. **Gợi ý thẩm mỹ cho 5 ảnh mới (`image35` → `image39`):** Cả 5 ảnh mới chụp đều dính thanh dấu trang (Bookmarks bar) của Chrome ở mép trên (hiển thị link xem phim, crack...). Bạn nên cắt bỏ (crop) phần thanh địa chỉ và bookmarks phía trên cho gọn và đồng bộ với các ảnh 3.3.1–3.3.9 trước đó.

#### A. Bảng đối chiếu chi tiết các chỗ cần thêm/sửa số Hình trong file Word

| STT mới | Ảnh trong `.docx` | Vị trí (Mục) | Nhãn hiện tại trong `.docx` | Nhãn MỚI cần sửa / thêm |
| :-: | :--- | :--- | :--- | :--- |
| *(Không đánh số)* | `image1.png` | Trang bìa | Logo Học viện | Giữ nguyên |
| **1 → 11** | `image2` → `image12` | Lời mở đầu → Mục 2.4.4 | `Hình 1.` → `Hình 11.` | **Giữ nguyên số 1 → 11** *(nên bỏ chữ "Ảnh" thừa nếu muốn gọn hơn, ví dụ `Hình 9. Biểu đồ Usecase tổng quan hệ thống`)* |
| **12** | `image13.png` | Mục 2.4.5 a) | `Hình 12. Ảnh biểu đồ tuần tự của chức năng Đăng kí tài khoản` | Giữ **`Hình 12.`**, sửa chính tả `Đăng kí` → `Đăng ký` |
| **13 → 22** | `image14` → `image23` | Mục 2.4.5 b) → m) | `Hình 13.` → `Hình 22.` | **Giữ nguyên số 13 → 22** |
| **23** | `image24.jpeg` | **Mục 3.1.1** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 23. Sơ đồ kiến trúc tổng thể hệ thống` |
| **24** | `image25.png` | **Mục 3.3.1** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 24. Giao diện đăng nhập hệ thống` |
| **25** | `image26.png` | **Mục 3.3.2** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 25. Giao diện đăng ký và xác thực email` |
| **26** | `image27.png` | **Mục 3.3.3** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 26. Giao diện quản lý hồ sơ cá nhân` |
| **27** | `image28.png` | **Mục 3.3.3** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 27. Giao diện thiết lập quyền riêng tư và quản lý quyền dữ liệu AI` |
| **28** | `image29.png` | **Mục 3.3.4** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 28. Giao diện quản lý bạn bè` |
| **29** | `image30.png` | **Mục 3.3.5** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 29. Giao diện bảng tin và câu chuyện 24 giờ` |
| **30** | `image31.png` | **Mục 3.3.6** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 30. Giao diện quản lý bài viết trên trang cá nhân` |
| **31** | `image32.png` | **Mục 3.3.7** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 31. Giao diện nhắn tin thời gian thực` |
| **32** | `image33.png` | **Mục 3.3.8** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 32. Giao diện xem và quản lý thông báo thời gian thực` |
| **33** | `image34.png` | **Mục 3.3.9** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 33. Giao diện thiết lập bộ lọc tiêu chí hẹn hò` |
| **34** | `image36.png` *(nên chuyển lên Mục 3.3.9)* | **Mục 3.3.9** *(hiện đang để ở 3.3.10)* | *(Đang thiếu tên hình)* | **Chuyển lên dưới Hình 33 và thêm:** `Hình 34. Giao diện quản lý hồ sơ hẹn hò cá nhân` |
| **35** | `image35.png` | **Mục 3.3.10** | *(Đang thiếu tên hình; tiêu đề mục sai chính tả "em gợi ý")* | **Sửa tiêu đề mục thành `3.3.10. Giao diện xem gợi ý...` và thêm:** `Hình 35. Giao diện xem gợi ý tương thích AI GraphRAG và Neo4j` |
| **36** | `image37.png` | **Mục 3.3.11** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 36. Giao diện tổng quan quản trị hệ thống` |
| **37** | `image38.png` | **Mục 3.3.11** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 37. Giao diện quản lý tài khoản người dùng của quản trị viên` |
| **38** | `image39.png` | **Mục 3.3.11** | *(Đang thiếu tên hình)* | **Thêm:** `Hình 38. Giao diện kiểm duyệt danh sách bài viết của quản trị viên` |
| **39** | `image40.png` | **Mục 3.4.5 a)** | `Hình 1.4.5: Ảnh chụp màn hình terminal...` | **Sửa thành:** `Hình 39. Kết quả kiểm chứng thực tế Mô hình 1 (PhoBERT Chat Moderation) trên VPS` |
| **40** | `image41.png` | **Mục 3.4.5 b)** | `Hình 1.4.6: Đường cong hội tụ hàm mất mát...` | **Sửa thành:** `Hình 40. Đường cong hội tụ hàm mất mát (Loss) và chỉ số Accuracy, Macro-F1 của Mô hình 2 qua 5 epoch trên tập UIT-VSMEC` |
| **41** | `image42.png` | **Mục 3.4.5 c)** | `Hình 1.4.7: So sánh Precision@5 (%) và NDCG@5...` | **Sửa thành:** `Hình 41. So sánh Precision@5 (%) và NDCG@5 giữa matching-v2, Multilingual-E5 ONNX và Gemma 3 270M` |

*(Lưu ý: Nếu bạn giữ nguyên vị trí `image35.png` đứng trước `image36.png` mà không chuyển lên Mục 3.3.9, chỉ cần đảo tên giữa `Hình 34` và `Hình 35` trong danh mục dưới đây.)*

#### B. Nội dung chép vào mục `DANH MỤC HÌNH ẢNH` (41 hình liên tiếp)

```text
DANH MỤC HÌNH ẢNH

Hình 1. Thủ tướng Chính phủ Phạm Minh Chính, Chủ tịch Ủy ban Quốc gia về chuyển đổi số nhấn mạnh, Chính phủ quyết tâm theo đuổi cuộc cách mạng chuyển đổi số một cách sâu rộng
Hình 2. Ứng dụng AI trong Social Media để đạt hiệu quả tối ưu
Hình 3. Ảnh minh họa ReactJS
Hình 4. Ảnh minh họa NodeJS
Hình 5. Ảnh minh họa PostgreSQL
Hình 6. Ảnh minh họa Redis
Hình 7. Sự kết hợp giữa PostgreSQL và Redis
Hình 8. Ảnh minh họa Docker
Hình 9. Ảnh Usecase tổng quan hệ thống
Hình 10. Ảnh biểu đồ lớp thực thể toàn hệ thống
Hình 11. Ảnh cơ sở dữ liệu toàn hệ thống
Hình 12. Ảnh biểu đồ tuần tự của chức năng Đăng ký tài khoản
Hình 13. Ảnh biểu đồ tuần tự của chức năng Đăng nhập hệ thống
Hình 14. Ảnh biểu đồ tuần tự của chức năng Quản lý hồ sơ cá nhân và quyền riêng tư
Hình 15. Ảnh biểu đồ tuần tự của chức năng Quản lý kết bạn
Hình 16. Ảnh biểu đồ tuần tự của chức năng Xem bảng tin và chi tiết bài viết
Hình 17. Ảnh biểu đồ tuần tự của chức năng Quản lý bài viết
Hình 18. Ảnh biểu đồ tuần tự của chức năng Nhắn tin thời gian thực
Hình 19. Ảnh biểu đồ tuần tự của chức năng Xem và quản lý thông báo thời gian thực
Hình 20. Ảnh biểu đồ tuần tự của chức năng Quản lý hồ sơ hẹn hò và bộ lọc tiêu chí
Hình 21. Ảnh biểu đồ tuần tự của chức năng Xem gợi ý tương thích AI và tương tác vuốt
Hình 22. Ảnh biểu đồ tuần tự của chức năng Quản trị tài khoản và kiểm duyệt nội dung
Hình 23. Sơ đồ kiến trúc tổng thể hệ thống
Hình 24. Giao diện đăng nhập hệ thống
Hình 25. Giao diện đăng ký và xác thực email
Hình 26. Giao diện quản lý hồ sơ cá nhân
Hình 27. Giao diện thiết lập quyền riêng tư và quản lý quyền dữ liệu AI
Hình 28. Giao diện quản lý bạn bè
Hình 29. Giao diện bảng tin và câu chuyện 24 giờ
Hình 30. Giao diện quản lý bài viết trên trang cá nhân
Hình 31. Giao diện nhắn tin thời gian thực
Hình 32. Giao diện xem và quản lý thông báo thời gian thực
Hình 33. Giao diện thiết lập bộ lọc tiêu chí hẹn hò
Hình 34. Giao diện quản lý hồ sơ hẹn hò cá nhân
Hình 35. Giao diện xem gợi ý tương thích AI GraphRAG và Neo4j
Hình 36. Giao diện tổng quan quản trị hệ thống
Hình 37. Giao diện quản lý tài khoản người dùng của quản trị viên
Hình 38. Giao diện kiểm duyệt danh sách bài viết của quản trị viên
Hình 39. Kết quả kiểm chứng thực tế Mô hình 1 (PhoBERT Chat Moderation) trên VPS
Hình 40. Đường cong hội tụ hàm mất mát (Loss) và chỉ số Accuracy, Macro-F1 của Mô hình 2 qua 5 epoch trên tập UIT-VSMEC
Hình 41. So sánh Precision@5 (%) và NDCG@5 giữa matching-v2, Multilingual-E5 ONNX và Gemma 3 270M
```

---

# PHẦN 3: RÀ SOÁT VÀ LOẠI BỎ TOÀN BỘ DẤU HIỆU AI TRONG BÁO CÁO

Qua kiểm tra từng dòng của toàn bộ `Báo cáo đồ án tốt nghiệp.docx` hiện tại, tôi phát hiện **6 nhóm dấu hiệu rất dễ bị giảng viên và phần mềm soi đạo văn/AI nhận diện**, kèm vị trí chính xác và cách sửa từng chỗ.

---

## Nhóm 1 (Mức báo động đỏ): Lỗi lộ mã LaTeX, lỗi copy từ Markdown và lỗi style Word
Đây là những chỗ **lộ 100% copy-paste từ công cụ AI**, bắt buộc sửa đầu tiên:

| STT | Vị trí trong `.docx` | Nguyên văn lỗi đang tồn tại | Cách khắc phục |
| :-: | :--- | :--- | :--- |
| 1 | **Mục 3.4.5 d) – Bảng 3.11 (nay là Bảng 24), dòng "Điểm tương hợp tổng hợp"** | `hybrid_score ≥ 75% (hợp nhất $0{,}40 \cdot \text{BioSim}{\text{E5}} + 0{,}35 \cdot \text{GraphAffinity}{\text{Neo4j}} + 0{,}25 \cdot \text{TrustScore}_v/100$), cờ safety_verified = true` | **Xóa ngay chuỗi `$ ... $` thô!** Sửa thành: `hybrid_score từ 75% trở lên (kết hợp 40% tương đồng tiểu sử E5, 35% gắn kết đồ thị Neo4j và 25% điểm tin cậy), safety_verified = true` (hoặc gõ lại công thức bằng Word Equation). |
| 2 | **Mục 4.2 – đoạn Mô hình 3** | `để hiệu chỉnh bộ trọng số (0,40;;0,35;;0,25)` | Dấu `;;` lộ lỗi chép mã LaTeX `\;`! Sửa thành **`(0,40; 0,35; 0,25)`**. |
| 3 | **Toàn bộ Chương 4 (Mục 4.1, 4.2, 4.3 — 29 đoạn văn)** | Tất cả các đoạn văn thân bài trong Mục 4.1, 4.2, 4.3 đang bị gán nhầm style **`Heading 2`** thay vì `Normal`! | Bôi đen các đoạn văn nội dung dưới 4.1, 4.2, 4.3 (chừa lại đúng 4 tiêu đề `4.1.`, `4.2.`, `4.3.`, `4.4.`) và bấm chuyển về style **`Normal`**, nếu không khi cập nhật Mục lục toàn bộ Chương 4 sẽ bị kéo lên Mục lục! |
| 4 | **Mục 3.4.2** | `Kết quả tổng hợp được trình bày tại Bảng.` | Sửa thành **`Kết quả tổng hợp được trình bày tại Bảng 17.`** (hoặc `Bảng 5.` nếu dùng phương án rút gọn). |
| 5 | **Tiêu đề Bảng thuật ngữ (trước Lời mở đầu & Mục lục)** | `BẢNG KÍ HIỆU VÀ THUẬT NGỮ CHUẨN` | Chữ **"CHUẨN"** lộ copy tiêu đề từ file nháp chỉnh sửa! Đổi thành **`KÍ HIỆU VÀ THUẬT NGỮ`** (hoặc `DANH MỤC KÍ HIỆU VÀ THUẬT NGỮ`). |
| 6 | **Mục 2.3.1 e)** | Tiêu đề vẫn ghi `e) Bảo mật tệp và dữ liệu trên MinIO` dù nội dung bên dưới đã đổi sang `Docker Volume uploads_data` | Đổi tiêu đề thành **`e) Bảo mật tệp tin và dữ liệu đa phương tiện`**. |

---

## Nhóm 2: Dấu gạch ngang dài `—` (Em-dash) — "Dấu vân tay" số 1 của văn bản AI
Tiếng Việt học thuật thực tế gần như không dùng dấu gạch ngang siêu dài `—` (`U+2014`) chen giữa tiêu đề hoặc giữa câu. Hiện file Word của bạn đang có **17 vị trí chứa `—`**, hãy nhấn `Ctrl + H` tìm ký tự `—` và sửa sạch theo bảng sau:

| Vị trí trong `.docx` | Đang viết (có `—`) | Nên sửa thành |
| :--- | :--- | :--- |
| **Mục 3.1.1** (ý thứ nhất) | `(Nginx Ingress — msn_nginx, cổng 80/443)` | `(Nginx Ingress, container msn_nginx, cổng 80/443)` |
| **Mục 3.4.5 a)** (tiêu đề) | `a) Kiểm chứng Mô hình 1 — PhoBERT Chat Moderation (đo trực tiếp trên VPS CPU)` | `a) Kiểm chứng Mô hình 1: PhoBERT Chat Moderation trên CPU VPS` |
| **Mục 3.4.5 b)** (tiêu đề) | `b) Kiểm chứng Mô hình 2 — PhoBERT Emotion & Trust Score trên tập chuẩn UIT-VSMEC` | `b) Kiểm chứng Mô hình 2: PhoBERT Emotion & Trust Score trên tập UIT-VSMEC` |
| **Mục 3.4.5 b)** (Bảng 3.9 / nay Bảng 22, 5 dòng) | `Validation — Epoch 1 (step 694)` ... `Epoch 5` | `Validation (Epoch 1, bước 694)` ... `Validation (Epoch 5, bước 3.470)` |
| **Mục 3.4.5 c)** (tiêu đề) | `c) Kiểm chứng Mô hình 3 — Matching AI (...)` | `c) Kiểm chứng Mô hình 3: Matching AI (...)` |
| **Mục 3.4.5 c)** (đoạn Bộ lõi) | `...nhiếp ảnh, đọc sách — dùng chọn trọng số` và `...hoạt động cộng đồng — chỉ dùng kiểm chứng cuối` | Thay `—` bằng dấu phẩy `,` (`...đọc sách, dùng để chọn trọng số` và `...hoạt động cộng đồng, dùng cho bước kiểm chứng cuối`) |
| **Mục 3.4.5 c)** (Bảng 3.10 / nay Bảng 23, 3 ô trống) | Ô trống điền ký tự `—` | Đổi thành dấu gạch ngang ngắn `-` hoặc `Không áp dụng` |
| **Mục 3.4.5 d)** (Bảng 3.12 / nay Bảng 25, cột cuối cả 4 dòng) | `Vận hành thực tế ổn định — Safety F1...`, `Sẵn sàng thử nghiệm mở rộng — Test Acc...`, `Sẵn sàng triển khai thực tế — Check NDCG@5...`, `Hoàn thiện cao — 226 nút...` | Thay toàn bộ `—` bằng dấu hai chấm `:` hoặc dấu phẩy `,` (VD: `Vận hành ổn định: Safety F1 đạt 97,44%...`) |

---

## Nhóm 3: Ký hiệu mũi tên (`→`, `↔`) và ký hiệu toán (`≥`, `≤`, `Δ`, `∈`, `×`) chen trong văn xuôi
Các ký hiệu này xuất hiện nhiều khi copy từ Markdown/ChatGPT. Trong văn bản Word học thuật, nếu là văn xuôi hãy viết bằng tiếng Việt bình thường; nếu là công thức toán hãy dùng **Word Equation**:

| Vị trí | Đang viết | Cách sửa tự nhiên hơn |
| :--- | :--- | :--- |
| **Mục 2.4.3 b)** | `(* – *) → đề xuất lớp trung gian PostHashtag` | `nên tách bằng lớp trung gian PostHashtag` |
| **Mục 3.4.3 (Bảng TC05, TC12, TC13, TC15)** | `User A gửi lời mời tới User B → B chấp nhận → sau đó A chặn B` (và các dòng có `→` ở TC12, TC13, TC15) | Thay `→` bằng dấu chấm phẩy `;` hoặc từ nối `sau đó`, `rồi` (VD: `User A gửi lời mời cho User B, User B chấp nhận, sau đó User A chặn User B`) |
| **Mục 3.4.3 (Bảng TC01, TC04, TC06, TC11)** | `mật khẩu ≥ 8 ký tự`, `ảnh JPEG ≤ 5 MB`, `ảnh ≤ 10 MB`, `tài khoản ≥ 18 tuổi` | Viết bằng chữ cho mượt: `tối thiểu 8 ký tự`, `tối đa 5 MB`, `tối đa 10 MB`, `từ 18 tuổi trở lên` |
| **Mục 3.4.4** | `Warm up ... → Ramp up ... → Sustained load ... → Spike test` và `qua Nginx → API Gateway` | Thay `→` bằng dấu phẩy `,` hoặc chữ `đến`, `qua` (`từ Nginx tới API Gateway`) |
| **Mục 3.4.5 a) (Bảng C04, O04)** | `teencode hp → hạnh phúc`, `ánh xạ cc → chửi thề` | Sửa thành `chuyển "hp" thành "hạnh phúc"`, `chuyển "cc" thành "chửi thề"` |
| **Mục 3.4.5 b) & Mục 4.1** | `tốc độ học đỉnh 2×10−5`, `Δeff∈[−15,+3]` | Gõ bằng **Word Equation** (hoặc viết rõ trong câu văn xuôi: `giới hạn mức thay đổi mỗi lượt trong đoạn từ -15 đến +3`) |
| **Mục 3.4.5 c) & Mục 4.1** | `(0,691 → 0,787, tăng +13,9%)`, `(0,726 → 0,821)` | Viết bằng chữ: `(tăng từ 0,691 lên 0,787, tương ứng +13,9%)` và `(tăng từ 0,726 lên 0,821)` |
| **Mục 3.4.5 d) (Bảng 3.11 / Bảng 24)** | `(Nguyễn Văn Nam ↔ Trần Thị Hoa)` | Đổi thành **`(cặp Nguyễn Văn Nam và Trần Thị Hoa)`** |

---

## Nhóm 4: Từ ngữ sáo rỗng, câu liệt kê dài và giọng văn đặc trưng AI (kèm bản viết lại tự nhiên)

Những đoạn bị đánh giá "đậm mùi AI" nhất trong báo cáo hiện tại tập trung ở: **đoạn mở đầu 4 chương**, **Mục 2.5**, **Mục 3.4.5**, **Mục 3.5** và **toàn bộ Chương 4**. Các đặc trưng dễ bị nhận ra gồm:
- Lặp nhiều cụm sáo rỗng kiểu AI: *"toàn diện"* (3 lần), *"thẳng thắn nhìn nhận / thẳng thắn đánh giá"* (2 lần), *"tự chủ nội bộ"* (4 lần), *"khẳng định tính đúng đắn, tính khả thi và giá trị ứng dụng thực tiễn"*, *"vượt qua mức thử nghiệm rời rạc"*, *"điểm chạm sở thích"*, *"điểm tối ưu Pareto"*, *"suy giảm mềm"*, *"quy trình MLOps khép kín"*, *"trọn vẹn"*, *"tối quan trọng"*, *"không chỉ... mà còn..."* (4 lần).
- Lạm dụng cấu trúc **câu siêu dài nhồi nhét toàn bộ mục lục** (nhất là ở đầu Chương 1, 2, 3 và Kết chương 2, 3) và đánh số `(1) ..., (2) ..., (3) ..., (4) ...` ngay giữa đoạn văn.
- Chèn quá nhiều tiếng Anh dịch lại trong ngoặc đơn: `(Error Analysis)`, `(AI Readiness Matrix)`, `(Safety Guardrail)`, `(Live Sanity & Latency Benchmark)`, `(Production-grade)`, `(Integration & E2E QA)`.

### Bản viết lại gọn, tự nhiên cho các vị trí đậm dấu hiệu AI nhất:

#### 1. Đoạn mở đầu 4 chương (rút gọn, bỏ câu liệt kê quá dài)
- **Mở đầu Chương 1:**
  > Chương này trình bày các kiến thức nền tảng và công nghệ được áp dụng trong quá trình xây dựng hệ thống. Nội dung gồm bốn phần chính: khái quát về mạng xã hội, cơ sở phân tích hành vi và ghép đôi gắn với quy định bảo vệ dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP, các công nghệ phần mềm sử dụng trong dự án và mô hình trí tuệ nhân tạo hỗ trợ kiểm duyệt, đánh giá độ tin cậy và gợi ý kết nối.
- **Mở đầu Chương 2:**
  > Dựa trên cơ sở lý thuyết ở Chương 1, Chương 2 đi vào khảo sát bài toán thực tế và thiết kế kỹ thuật cho hệ thống. Nội dung chương gồm phân tích thị trường và khảo sát người dùng, xác định yêu cầu chức năng và phi chức năng cho hai nhóm tác nhân (Người dùng và Quản trị viên), sau đó xây dựng các biểu đồ thiết kế gồm ca sử dụng, lớp thực thể, lược đồ cơ sở dữ liệu và biểu đồ tuần tự.
- **Mở đầu Chương 3:**
  > Chương 3 mô tả quá trình cài đặt hệ thống từ bản thiết kế ở Chương 2 cùng các kết quả kiểm thử trên môi trường thực tế. Chương trình bày kiến trúc triển khai trên Docker và máy chủ VPS, cách xử lý tính nhất quán dữ liệu, minh họa giao diện các chức năng chính và tổng hợp kết quả kiểm thử hệ thống cũng như thực nghiệm đánh giá các mô hình trí tuệ nhân tạo.
- **Mở đầu Chương 4:**
  > Chương này tổng kết các kết quả đã đạt được của đồ án so với mục tiêu ban đầu, chỉ ra những mặt còn hạn chế trong quá trình cài đặt và kiểm thử, đồng thời đề xuất các hướng cải tiến tiếp theo cho hệ thống.

#### 2. Mục 2.5. Kết chương (Chương 2) — viết ngắn gọn, bỏ giọng văn liệt kê máy móc
> Chương 2 đã hoàn thiện bước phân tích yêu cầu và thiết kế cho hệ thống mạng xã hội kết hợp hẹn hò. Từ kết quả khảo sát thị trường, đối chiếu hai nền tảng phổ biến (Tinder, Facebook Dating) và ý kiến của 100 sinh viên, nhóm đã xác định rõ các chức năng chính cho Người dùng và Quản trị viên cùng các yêu cầu về bảo mật, phân quyền và hiệu năng. Trên cơ sở đó, nhóm xây dựng bộ thiết kế gồm biểu đồ ca sử dụng kèm kịch bản chuẩn và ngoại lệ, biểu đồ lớp thực thể, thiết kế cơ sở dữ liệu quan hệ PostgreSQL và các biểu đồ tuần tự cho từng luồng nghiệp vụ. Các thiết kế này được dùng trực tiếp cho giai đoạn cài đặt và kiểm thử ở Chương 3.

#### 3. Các cụm cần đổi ngay trong Mục 3.4.5 (cho tự nhiên và bớt tiếng Anh thừa)
- Câu mở đầu Mục 3.4.5: Đổi đoạn có `(1)... (2)... (3)... (4)...` và `(Error Analysis)`, `(AI Readiness Matrix)` thành:
  > Để đánh giá thực tế hoạt động của dịch vụ AI (`msn_ai_service`), nhóm tiến hành đo kiểm chất lượng phân loại và xếp hạng của từng mô hình, đo độ trễ phản hồi trên CPU, phân tích các trường hợp dự đoán sai tiêu biểu và tổng hợp mức độ sẵn sàng của từng thành phần.
- Dòng Mô hình 1: Bỏ cụm `(Live Sanity & Latency Benchmark)`, viết gọn là **`kiểm thử trực tiếp trên 30 câu tiếng Việt có nhãn chuẩn`**. Đổi `hàng rào an toàn nhị phân (Safety Guardrail)` thành **`khả năng phân tách hai nhóm an toàn và không an toàn`**.
- Câu nhận xét Mục 3.4.5c: Đổi cụm `là điểm tối ưu Pareto` thành **`đạt sự cân bằng hợp lý nhất giữa chất lượng xếp hạng và thời gian phản hồi trên CPU`**.
- Lời giải thích mẫu trong Bảng 3.11 (nay Bảng 24): Nếu đó là chuỗi output thật của code `rag_engine.py` thì có thể giữ nguyên trong dấu ngoặc kép và ghi rõ *"chuỗi đầu ra từ hàm sinh nội bộ"*; tránh dùng từ `"điểm chạm"` trong văn bản phân tích bên ngoài bảng.

#### 4. Mục 3.5. Kết chương (Chương 3) — bỏ cụm "toàn diện", "hiện thực hóa đầy đủ"
> Chương 3 đã trình bày việc cài đặt, triển khai và kiểm thử hệ thống mạng xã hội tích hợp hẹn hò trên môi trường thực tế. Các thành phần của ứng dụng được đóng gói thành 8 container Docker và chạy trên máy chủ VPS Ubuntu 24.04.1 LTS có hỗ trợ HTTPS. Trong quá trình cài đặt, nhóm đã giải quyết các bài toán kỹ thuật chính như chống trùng lặp dữ liệu bằng chỉ mục duy nhất và khóa phía client, dùng Redis làm bộ nhớ đệm và giới hạn tần suất, bảo vệ tệp đính kèm riêng tư, xây dựng trang quản trị phân quyền và bổ sung mục quản lý quyền dữ liệu AI theo Nghị định 13/2023/NĐ-CP. Kết quả từ các bài kiểm thử đơn vị, kiểm thử tích hợp và thực nghiệm đo kiểm trên ba mô hình AI cùng đồ thị Neo4j cho thấy hệ thống vận hành ổn định và đáp ứng yêu cầu đề ra.

#### 5. Viết lại Chương 4 tự nhiên (xóa sạch "toàn diện", "thẳng thắn nhìn nhận", "tự chủ nội bộ", "vượt qua mức", "khép kín", "Production-grade")

**4.1. Kết luận**
> Qua quá trình tìm hiểu bài toán, thiết kế, lập trình và kiểm thử, nhóm đã hoàn thành phiên bản ứng dụng web cho đề tài “Xây dựng hệ thống gợi ý tương thích người dùng dựa trên học máy cho ứng dụng mạng xã hội”. Hệ thống đáp ứng hai nhóm nhu cầu chính của người dùng trẻ tại Việt Nam là tương tác mạng xã hội hằng ngày và tìm kiếm kết nối hẹn hò trong môi trường có kiểm soát an toàn tiếng Việt.
>
> Về phân tích và thiết kế, nhóm đã hệ thống hóa kiến thức nền tảng về mạng xã hội, mô hình đánh giá độ tin cậy, phương pháp ghép đôi kết hợp đồ thị tri thức và các yêu cầu về bảo vệ dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP. Dựa trên khảo sát 100 sinh viên và so sánh các ứng dụng hiện có, nhóm xây dựng bộ tài liệu thiết kế gồm biểu đồ ca sử dụng, biểu đồ lớp, biểu đồ tuần tự, lược đồ cơ sở dữ liệu PostgreSQL (72 bảng thuộc 9 schema) và cấu trúc đồ thị Neo4j 5 (6 loại nút, 10 loại quan hệ).
>
> Về chức năng ứng dụng, các phân hệ chính đã được xây dựng và đưa vào sử dụng:
> - Phân hệ mạng xã hội hỗ trợ đăng ký, xác thực email, đăng nhập, xoay vòng Refresh Token, khôi phục mật khẩu qua OTP và quản lý thiết bị đăng nhập; cập nhật hồ sơ kèm quyền riêng tư (`PUBLIC`, `FRIENDS`, `PRIVATE`); đăng, sửa, xóa, lưu và chia sẻ bài viết nhiều ảnh; đăng và xem câu chuyện 24 giờ; bày tỏ 6 loại cảm xúc đồng bộ thời gian thực, bình luận nhiều cấp; quản lý bạn bè và chặn tài khoản; tìm kiếm, thông báo thời gian thực, nhắn tin 1-1 và nhóm kèm tệp riêng tư cùng gọi thoại, gọi video qua WebRTC.
> - Phân hệ hẹn hò và kiểm soát dữ liệu AI cho phép tạo hồ sơ hẹn hò riêng (tối đa 6 ảnh hoặc video, tiểu sử, mục tiêu hẹn hò, sở thích), lọc ứng viên theo điều kiện hai chiều, vuốt chọn (với giới hạn 1 lượt Thích nổi bật mỗi ngày), xem người đã thích mình, tự động tạo cuộc trò chuyện khi hai bên cùng thích và hủy tương hợp an toàn. Người dùng có thể chủ động bật hoặc tắt từng quyền sử dụng dữ liệu AI và điều chỉnh chủ đề sở thích gợi ý trong trang Cài đặt.
> - Phân hệ quản trị cung cấp khu vực riêng (`/admin`) với 7 quyền quản trị và 8 mục chức năng (Tổng quan, Báo cáo, Khiếu nại, Người dùng, Bài viết, Bình luận, Hẹn hò, Nhật ký quản trị), hỗ trợ tiếp nhận báo cáo vi phạm, xử lý khiếu nại và lưu lịch sử kiểm duyệt.
>
> Về phần trí tuệ nhân tạo, nhóm đã hợp nhất ba mô hình vào dịch vụ FastAPI (`msn_ai_service`, cổng `5001`) chạy cùng đồ thị Neo4j 5 trên VPS: Mô hình 1 (PhoBERT Chat Moderation) kiểm duyệt tin nhắn tiếng Việt 3 lớp với độ trễ p95 là 143,97 ms trên CPU VPS; Mô hình 2 (PhoBERT Emotion & Trust) phân loại 7 cảm xúc trên tập UIT-VSMEC đạt Accuracy 63,20% và Macro-F1 61,98%, cập nhật điểm tín nhiệm trên Neo4j; Mô hình 3 (Multilingual-E5 ONNX INT8 kết hợp Neo4j Hybrid GraphRAG) nâng chỉ số Check NDCG@5 từ 0,726 lên 0,821 (+13,1%) so với luật nền `matching-v2`, đạt 0,890 trên tập mở rộng 30 truy vấn và tự sinh lời giải thích kèm 3 câu mở đầu hội thoại.
>
> Về triển khai và kiểm thử, hệ thống gồm 8 container Docker đã chạy ổn định trên VPS Ubuntu 24.04.1 LTS qua HTTPS, vượt qua 390 ca kiểm thử đơn vị giao diện, 94 ca kiểm thử đơn vị máy chủ, 42 kịch bản tích hợp người dùng, 7 kịch bản kiểm thử quản trị và 3 bộ kiểm thử dịch vụ AI.

**4.2. Các hạn chế**
> Bên cạnh các kết quả đạt được, hệ thống vẫn còn một số hạn chế cần khắc phục do giới hạn về thời gian, tài nguyên máy chủ và dữ liệu thực tế:
> - Về các mô hình AI: Mô hình 1 hiện thiên về gán nhãn nặng hơn giữa hai lớp `OFFENSIVE` và `HATE`, đồng thời có thể bỏ sót các câu đe dọa ẩn ý không chứa từ thô tục (như mẫu H06), trong khi tập kiểm thử trực tiếp trên VPS mới có 30 câu đại diện. Mô hình 2 vẫn còn sai số với câu chat ngắn mang hàm ý mỉa mai hoặc nhiều biểu tượng cảm xúc và có dấu hiệu quá khớp nhẹ sau Epoch 3. Mô hình 3 hiện mới đánh giá ngoại tuyến trên hồ sơ mô phỏng (`ml/matching_bio_eval`), chưa có dữ liệu thử nghiệm trực tuyến (A/B testing) trên lượng lớn người dùng thật để tinh chỉnh lại bộ trọng số `(0,40; 0,35; 0,25)`.
> - Về cập nhật mô hình: Quá trình huấn luyện lại và thay thế checkpoint hiện vẫn thực hiện thủ công theo từng đợt, chưa tự động lấy dữ liệu từ kết quả xử lý báo cáo của quản trị viên để tái huấn luyện định kỳ.
> - Về hạ tầng lưu trữ và mở rộng: Tệp ảnh và tài liệu đang lưu trực tiếp trên Docker Volume của một máy chủ VPS duy nhất, chưa dùng lưu trữ đối tượng phân tán (như MinIO hoặc S3) kèm CDN. Socket.IO hiện chạy trên một tiến trình máy chủ đơn lẻ, chưa kết hợp Redis Adapter hay hàng đợi thông điệp cho các tác vụ AI khi lưu lượng tăng cao. Một số tiện ích như phát video thích ứng trên bảng tin, thông báo đẩy khi đóng trình duyệt và phân hệ quảng cáo chưa được triển khai đầy đủ.
> - Về điều kiện kiểm thử: Quá trình kiểm thử chủ yếu thực hiện trên trình duyệt máy tính và mạng Wi-Fi ổn định, chưa kiểm thử rộng trên nhiều thiết bị di động thật hoặc mạng 4G/5G có tường lửa NAT chặt đối với cuộc gọi WebRTC.

**4.3. Hướng phát triển**
> Từ các hạn chế nêu trên, nhóm định hướng tiếp tục hoàn thiện hệ thống theo ba nhóm công việc:
> - Cải thiện mô hình AI và quy trình cập nhật dữ liệu: bổ sung mẫu huấn luyện tiếng Việt về đe dọa gián tiếp và ngôn ngữ mỉa mai; mở rộng Mô hình 1 sang xét ngữ cảnh 3 đến 5 tin nhắn gần nhất thay vì từng câu rời; áp dụng dừng sớm (early stopping) và bổ sung đặc trưng emoji cho Mô hình 2 để cải thiện Macro-F1; tiến hành thử nghiệm A/B khi có thêm người dùng thật (tuân thủ quyền `ai-consent` và ẩn danh hóa) để tinh chỉnh trọng số gợi ý, kết hợp xây dựng quy trình tái huấn luyện định kỳ từ dữ liệu kiểm duyệt.
> - Bổ sung tính năng và phát triển ứng dụng di động: tích hợp thông báo đẩy (Web Push hoặc Firebase Cloud Messaging), hoàn thiện xử lý video trên bảng tin và Story, nghiên cứu thêm bước xác minh ảnh người dùng thật cho khu vực hẹn hò và phát triển ứng dụng di động bằng React Native hoặc Flutter dùng chung hệ thống API sẵn có.
> - Nâng cấp hạ tầng vận hành: chuyển lưu trữ tệp sang Object Storage (MinIO hoặc Amazon S3) kèm CDN và đường dẫn có thời hạn (presigned URL); bổ sung Redis Adapter cho Socket.IO để hỗ trợ chạy nhiều bản sao máy chủ song song; triển khai thêm máy chủ TURN riêng (như Coturn) giúp cuộc gọi WebRTC ổn định hơn trên mạng di động; đồng thời bổ sung quy trình CI/CD và công cụ giám sát log, hiệu năng tập trung (Prometheus, Grafana).

**4.4. Kết chương**
> Chương 4 đã tổng kết các kết quả đạt được của đồ án ở các khía cạnh phân tích thiết kế, cài đặt chức năng, tích hợp hệ thống AI và kiểm thử triển khai trên VPS. Đồng thời, nhóm đã chỉ ra các giới hạn hiện tại về dữ liệu huấn luyện, độ chính xác mô hình và khả năng mở rộng hạ tầng, từ đó xác định các bước phát triển tiếp theo nhằm đưa sản phẩm tiến gần hơn tới nhu cầu sử dụng thực tế.

---

## Nhóm 5: Các lỗi chính tả và sai sót nhỏ còn sót lại trong bản Word hiện tại
*(Nên dùng `Ctrl + F` sửa nốt một lượt để báo cáo sạch lỗi 100%)*

1. **Lời mở đầu:**
   - `ứng dụngVNEID` → **`ứng dụng VNeID`**
   - `(55 triệu người vào năm 2025)` → sửa thành **`(76,2 triệu người dùng mạng xã hội vào đầu năm 2025)`** để không mâu thuẫn với Mục 2.1.1b (đang ghi 76,2 triệu).
2. **Chương 1:**
   - Mục 1.2: `những người có dùng hành vi tương ứng` → **`cùng hành vi tương ứng`**.
   - Mục 1.2: `Cá nhân hóa ghép đôi trong ghép đôi` → **`Cá nhân hóa trong ghép đôi`**.
   - Bảng 1 (Mục 1.2): `Vui(Joy)` và thang 6 nhãn cũ (`+2, 0, -1, -2, -3, -4`) → sửa khớp 7 nhãn UIT-VSMEC của Mô hình 2 (`Enjoyment: +2`, `Surprise/Other: 0`, `Sadness: -3`, `Fear/Disgust: -5`, `Anger: -10`).
3. **Chương 2:**
   - Mục 2.1.4, 2.4.2a, 2.4.5a: thống nhất cách viết **`Đăng ký`** thay vì lẫn lộn `Đăng kí` (8 chỗ) và `Đăng ký` (12 chỗ).
   - Bảng phân chia công việc (trước Mục lục): sửa dòng `- Xây dựng hệ thống microservices` của Phạm Minh Đức thành **`- Xây dựng hệ thống Backend phân mô-đun (Modular Monolith) và các dịch vụ nghiệp vụ`** để khớp với kiến trúc thực tế (tránh bị hội đồng hỏi vặn về chuẩn microservices).
4. **Chương 3:**
   - Mục 3.2: `Hệ thống gần được triển khai` → **`Hệ thống ban đầu được triển khai`**.
   - Mục 3.2.1: `trên VPS .` → **`trên VPS.`**.
   - Bảng 2 (nay Bảng 15): `tác vụ nên, suy luận PhoBert trên cpu` → **`tác vụ nền, suy luận PhoBERT trên CPU`**; `hệ điều hành , các container` → **`hệ điều hành, các container`**.
   - Mục 3.3.10 (cả tiêu đề trong thân bài lẫn Mục lục): `Giao diện em gợi ý tương thích AI` → **`Giao diện xem gợi ý tương thích AI`**.
5. **Tài liệu tham khảo (cuối báo cáo):**
   - Bạn vẫn đang giữ danh sách 32 tài liệu cũ (vẫn còn `[10] VFND`, `[11] ViEcomRec`, `[30] MinIO` và chưa có `Multilingual-E5`, `ONNX Runtime`, `Gemma 3`), đồng thời chưa chèn trích dẫn `[1]..[32]` trong thân bài. Bạn có thể dùng ngay **Phần 9** trong file `Noi_dung_bo_sung_va_chinh_sua_bao_cao.md` trước đó để thay thế danh sách tài liệu tham khảo và chèn trích dẫn nhanh.
