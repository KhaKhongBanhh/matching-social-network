# HƯỚNG DẪN TRIỂN KHAI SERVER API PHÂN TÍCH CẢM XÚC & CHẤM ĐIỂM (PHOBERT)
> **Đồ Án Tốt Nghiệp: AI Chấm Điểm Cảm Xúc & Độ Tin Cậy (Emotion & Trust Score)**  
> **Mục tiêu:** Đóng gói mô hình AI thành RESTful API Server với giao diện tài liệu Swagger UI tự động và mở cổng Public ra toàn cầu qua Ngrok để bất kỳ ai cũng có thể test trực tuyến.

---

## 📌 MỤC LỤC
1. [Tổng Quan Kiến Trúc](#1-tổng-quan-kiến-trúc)
2. [Chuẩn Bị Môi Trường](#2-chuẩn-bị-môi-trường)
3. [Tạo Mã Nguồn Server API (`server.py`)](#3-tạo-mã-nguồn-server-api-serverpy)
4. [Đăng Ký & Cấu Hình Ngrok](#4-đăng-ký--cấu-hình-ngrok)
5. [Khởi Chạy Server & Public Ra Internet](#5-khởi-chạy-server--public-ra-internet)
6. [Hướng Dẫn Người Khác Sử Dụng API Trực Tuyến](#6-hướng-dẫn-người-khác-sử-dụng-api-trực-tuyến)
   - [Cách 1: Trải nghiệm trực tiếp trên Swagger UI (Trình duyệt)](#cách-1-trải-nghiệm-trực-tiếp-trên-swagger-ui-trình-duyệt)
   - [Cách 2: Gọi API bằng cURL / Postman](#cách-2-gọi-api-bằng-curl--postman)
   - [Cách 3: Gọi API bằng Python](#cách-3-gọi-api-bằng-python)
   - [Cách 4: Tích hợp vào Web Frontend (JavaScript)](#cách-4-tích-hợp-vào-web-frontend-javascript)
7. [Các Lưu Ý Quan Trọng & Xử Lý Lỗi](#7-các-lưu-ý-quan-trọng--xử-lý-lỗi)

---

## 1. TỔNG QUAN KIẾN TRÚC

```
[ Người dùng / Ứng dụng ngoài ]
               │
               ▼ (Gọi qua Internet - HTTPS)
┌───────────────────────────────────────────────┐
│        Ngrok Public Tunnel (HTTPS URL)        │
│   https://<random-id>.ngrok-free.app/docs     │
└──────────────────────┬────────────────────────┘
                       │
                       ▼ (Forward về cổng Localhost)
┌───────────────────────────────────────────────┐
│       FastAPI + Uvicorn Server (Port 8000)    │
│  - Swagger UI: /docs                          │
│  - Endpoint: POST /api/v1/predict             │
│  - Endpoint: POST /api/v1/predict/batch       │
│  - Endpoint: GET  /health                     │
└──────────────────────┬────────────────────────┘
                       │
                       ▼ (Nạp trực tiếp từ outputs/)
┌───────────────────────────────────────────────┐
│       Mô Hình PhoBERT + Trust Scoring Engine  │
│  - outputs/phobert_emotion_trust_v2/          │
│  - Tiền xử lý: underthesea + regex            │
│  - 7 Nhãn: Enjoyment, Sadness, Anger, Fear,   │
│            Surprise, Disgust, Other           │
└───────────────────────────────────────────────┘
```

---

## 2. CHUẨN BỊ MÔI TRƯỜNG

Mở cửa sổ **Terminal** / **PowerShell** / **Command Prompt** tại thư mục dự án và kích hoạt môi trường ảo Python của bạn (nếu có).

### Cài đặt các thư viện phục vụ Server & Tunnel:
```bash
pip install fastapi "uvicorn[standard]" pyngrok pydantic
```

> **Ghi chú:** Dự án của bạn đã có sẵn các thư viện AI: `torch`, `transformers`, `underthesea`, `numpy`. Nếu chuyển sang máy mới, cần cài đặt thêm:
> ```bash
> pip install torch transformers underthesea
> ```

---

## 3. TẠO MÃ NGUỒN SERVER API (`server.py`)

Hãy tạo một file mới có tên là `server.py` đặt ngay tại thư mục gốc của dự án (`AI_cham_diem_cam_xuc/server.py`).

Dán toàn bộ đoạn mã nguồn hoàn chỉnh dưới đây vào file `server.py`:

```python
"""
SERVER API PHÂN TÍCH CẢM XÚC & CHẤM ĐIỂM TIN CẬY (PHOBERT)
FastAPI + Swagger UI + Tự động mở Ngrok Tunnel
"""

import os
import re
import time
from typing import List, Dict
import torch
import numpy as np
from underthesea import word_tokenize
from transformers import AutoTokenizer, AutoModelForSequenceClassification

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field

# ==============================================================================
# 1. CẤU HÌNH ĐƯỜNG DẪN & THIẾT BỊ
# ==============================================================================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Ưu tiên thư mục final_model nếu có, nếu không lấy trực tiếp thư mục model cha
MODEL_DIR_FINAL = os.path.join(BASE_DIR, "outputs", "phobert_emotion_trust_v2", "final_model")
MODEL_DIR_DEFAULT = os.path.join(BASE_DIR, "outputs", "phobert_emotion_trust_v2")

if os.path.isdir(MODEL_DIR_FINAL) and os.path.isfile(os.path.join(MODEL_DIR_FINAL, "config.json")):
    MODEL_PATH = MODEL_DIR_FINAL
else:
    MODEL_PATH = MODEL_DIR_DEFAULT

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
MAX_LEN = 256

# Trọng số điểm tin cậy biến thiên theo cảm xúc (Trust Delta)
TRUST_DELTA_MAP = {
    "Enjoyment": 2,
    "Sadness": -3,
    "Anger": -10,
    "Fear": -5,
    "Surprise": 0,
    "Disgust": -5,
    "Other": 0
}

# ==============================================================================
# 2. HÀM TIỀN XỬ LÝ VĂN BẢN (ĐỒNG BỘ CHÍNH XÁC VỚI LÚC TRAIN)
# ==============================================================================
def clean_text(text: str) -> str:
    text = str(text).strip().lower()
    text = re.sub(r"http\S+|www\.\S+", " ", text)
    text = re.sub(r"[^\w\sàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ_]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text

def vn_nlp_preprocess(text: str) -> str:
    text = clean_text(text)
    try:
        text = word_tokenize(text, format="text")
    except Exception:
        pass
    return text

# ==============================================================================
# 3. TẢI MÔ HÌNH VÀ TOKENIZER VÀO BỘ NHỚ
# ==============================================================================
print(f"[*] Đang tải mô hình từ: {MODEL_PATH}")
print(f"[*] Thiết bị tính toán (Device): {DEVICE.upper()}")

try:
    tokenizer = AutoTokenizer.from_pretrained(MODEL_PATH, use_fast=False)
    model = AutoModelForSequenceClassification.from_pretrained(MODEL_PATH).to(DEVICE)
    model.eval()
    print("[✓] Nạp mô hình PhoBERT thành công!")
except Exception as e:
    print(f"[!] Lỗi khi tải mô hình: {e}")
    raise e

# ==============================================================================
# 4. ĐỊNH NGHĨA FASTAPI & PYDANTIC SCHEMA CHO SWAGGER UI
# ==============================================================================
app = FastAPI(
    title="AI Emotion & Trust Scoring API",
    description="""
    Hệ thống API Phân tích Cảm xúc & Tính toán Điểm Tin cậy (Trust Score) tiếng Việt.
    - **Mô hình cốt lõi:** PhoBERT (`vinai/phobert-base`) fine-tuned trên dữ liệu cảm xúc.
    - **Các nhãn hỗ trợ:** Enjoyment, Sadness, Anger, Fear, Surprise, Disgust, Other.
    - **Tác giả:** Nhóm Đồ Án Tốt Nghiệp.
    """,
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Cho phép gọi từ mọi Domain / Web App khác (Bypass CORS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class SingleTextRequest(BaseModel):
    sentence: str = Field(..., example="Hôm nay tôi rất vui vì công việc tiến triển rất tốt!", description="Câu văn bản tiếng Việt cần phân tích")

class BatchTextRequest(BaseModel):
    sentences: List[str] = Field(..., example=[
        "Sản phẩm dùng rất thích, đóng gói cẩn thận!",
        "Thái độ phục vụ của nhân viên quá tệ, tôi rất bực mình",
        "Tôi lo lắng không biết chuyến bay có bị hoãn không"
    ], description="Danh sách các câu văn bản tiếng Việt")

class PredictionResult(BaseModel):
    input_text: str
    preprocessed_text: str
    emotion: str
    confidence: float
    trust_delta: int
    probabilities: Dict[str, float]

class SingleResponse(BaseModel):
    status: str
    latency_ms: float
    data: PredictionResult

class BatchResponse(BaseModel):
    status: str
    latency_ms: float
    total_items: int
    data: List[PredictionResult]

# ==============================================================================
# 5. HÀM INFERENCE NỘI BỘ
# ==============================================================================
def run_predict(raw_text: str) -> PredictionResult:
    prep_text = vn_nlp_preprocess(raw_text)
    
    inputs = tokenizer(
        prep_text,
        return_tensors="pt",
        truncation=True,
        max_length=MAX_LEN
    )
    inputs = {k: v.to(DEVICE) for k, v in inputs.items()}

    with torch.no_grad():
        outputs = model(**inputs)
        probs = torch.softmax(outputs.logits, dim=-1).cpu().numpy()[0]

    pred_id = int(np.argmax(probs))
    pred_label = model.config.id2label[pred_id]
    confidence = float(probs[pred_id])
    trust_delta = TRUST_DELTA_MAP.get(pred_label, 0)

    all_probs = {
        model.config.id2label[i]: round(float(probs[i]), 4)
        for i in range(len(probs))
    }

    return PredictionResult(
        input_text=raw_text,
        preprocessed_text=prep_text,
        emotion=pred_label,
        confidence=round(confidence, 4),
        trust_delta=trust_delta,
        probabilities=all_probs
    )

# ==============================================================================
# 6. ENDPOINTS API
# ==============================================================================
@app.get("/", include_in_schema=False)
def index():
    """Tự động chuyển hướng trang chủ sang giao diện Swagger UI"""
    return RedirectResponse(url="/docs")

@app.get("/health", tags=["System"])
def health_check():
    """Kiểm tra tình trạng hoạt động của Server và Model"""
    return {
        "status": "healthy",
        "model_loaded": model is not None,
        "device": DEVICE,
        "model_path": MODEL_PATH
    }

@app.post("/api/v1/predict", response_model=SingleResponse, tags=["Prediction"])
def predict_single(request: SingleTextRequest):
    """
    **Phân tích cảm xúc & chấm điểm cho 1 câu đơn lẻ**
    - Trả về nhãn cảm xúc, độ tự tin (0.0 -> 1.0) và điểm biến động độ tin cậy (`trust_delta`).
    """
    if not request.sentence.strip():
        raise HTTPException(status_code=400, detail="Sentence không được để trống!")

    start_time = time.time()
    result = run_predict(request.sentence)
    latency = round((time.time() - start_time) * 1000, 2)

    return SingleResponse(
        status="success",
        latency_ms=latency,
        data=result
    )

@app.post("/api/v1/predict/batch", response_model=BatchResponse, tags=["Prediction"])
def predict_batch(request: BatchTextRequest):
    """
    **Phân tích cảm xúc cho một danh sách nhiều câu cùng lúc**
    - Tối ưu phân tích hàng loạt cho tập dữ liệu lớn.
    """
    if not request.sentences:
        raise HTTPException(status_code=400, detail="Danh sách sentences không được rỗng!")

    start_time = time.time()
    results = [run_predict(s) for s in request.sentences]
    latency = round((time.time() - start_time) * 1000, 2)

    return BatchResponse(
        status="success",
        latency_ms=latency,
        total_items=len(results),
        data=results
    )

# ==============================================================================
# 7. KHỞI CHẠY SERVER VỚI NGROK
# ==============================================================================
if __name__ == "__main__":
    import uvicorn
    from pyngrok import ngrok

    PORT = 8000
    
    # --------------------------------------------------------------------------
    # ĐIỀN AUTHTOKEN NGROK CỦA BẠN VÀO ĐÂY (NẾU ĐÃ ĐĂNG KÝ)
    # ngrok.set_auth_token("DIEN_AUTHTOKEN_CUA_BAN_VAO_DAY")
    # --------------------------------------------------------------------------
    
    try:
        public_url = ngrok.connect(PORT).public_url
        print("\n" + "=" * 70)
        print("🚀 SERVER ĐÃ ĐƯỢC MỞ PUBLIC THÀNH CÔNG RA INTERNET!")
        print(f"👉 URL Gốc (Ngrok Tunnel) : {public_url}")
        print(f"👉 Link Swagger UI Online : {public_url}/docs")
        print(f"👉 Link ReDoc Online      : {public_url}/redoc")
        print(f"👉 Localhost API          : http://127.0.0.1:{PORT}/docs")
        print("=" * 70 + "\n")
    except Exception as e:
        print(f"[!] Không thể mở Ngrok tự động: {e}")
        print("[!] Bạn có thể dùng ngrok qua terminal: 'ngrok http 8000'")

    uvicorn.run("server:app", host="0.0.0.0", port=PORT, reload=False)
```

---

## 4. ĐĂNG KÝ & CẤU HÌNH NGROK

Ngrok hiện tại yêu cầu tài khoản miễn phí để sử dụng đường hầm (tunnel):

1. Truy cập trang web chính thức của Ngrok: [https://dashboard.ngrok.com/signup](https://dashboard.ngrok.com/signup)
2. Đăng ký một tài khoản miễn phí (có thể chọn **Sign in with Google** hoặc **GitHub** để làm nhanh trong 10 giây).
3. Sau khi đăng nhập, vào mục **Your Authtoken** (hoặc truy cập: [https://dashboard.ngrok.com/get-started/your-authtoken](https://dashboard.ngrok.com/get-started/your-authtoken)).
4. Sao chép chuỗi mã Token bí mật (ví dụ: `2mX9...ABC123xyz`).
5. Bạn có 2 cách để nạp token này vào máy tính:
   - **Cách A (Cấu hình qua terminal 1 lần duy nhất):**
     ```bash
     ngrok config add-authtoken <TOKEN_CỦA_BẠN>
     ```
   - **Cách B (Điền trực tiếp vào file `server.py`):**
     Mở file `server.py`, tìm đến dòng:
     ```python
     # ngrok.set_auth_token("DIEN_AUTHTOKEN_CUA_BAN_VAO_DAY")
     ```
     Bỏ dấu `#` và thay token của bạn vào:
     ```python
     ngrok.set_auth_token("2mX9...ABC123xyz")
     ```
   - **Cách C (Khuyến nghị — bản trong `matching-social-network`):**
     `server.py` trong thư mục này **không ghi cứng token** mà đọc từ biến môi trường `NGROK_AUTHTOKEN`:
     ```powershell
     $env:NGROK_AUTHTOKEN = "<TOKEN_CỦA_BẠN>"
     python server.py
     ```
     Nếu không đặt biến này, pyngrok dùng token đã lưu bằng Cách A (nếu có).

---

## 5. KHỞI CHẠY SERVER & PUBLIC RA INTERNET

Mở cửa sổ dòng lệnh tại thư mục chứa file `server.py` và chạy lệnh:

```bash
python server.py
```

### Kết quả xuất hiện trên màn hình console:
```text
[*] Đang tải mô hình từ: D:\DU AN HTML\DO AN TOT NGHIEP\AI_cham_diem_cam_xuc\outputs\phobert_emotion_trust_v2\final_model
[*] Thiết bị tính toán (Device): CPU
[✓] Nạp mô hình PhoBERT thành công!

======================================================================
🚀 SERVER ĐÃ ĐƯỢC MỞ PUBLIC THÀNH CÔNG RA INTERNET!
👉 URL Gốc (Ngrok Tunnel) : https://abcd-123-45-67.ngrok-free.app
👉 Link Swagger UI Online : https://abcd-123-45-67.ngrok-free.app/docs
👉 Link ReDoc Online      : https://abcd-123-45-67.ngrok-free.app/redoc
👉 Localhost API          : http://127.0.0.1:8000/docs
======================================================================
INFO:     Started server process [12345]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
```

> ⚠️ **LƯU Ý:** Luôn giữ cửa sổ terminal này mở. Khi tắt terminal, server và đường link ngrok sẽ dừng lại.

---

## 6. HƯỚNG DẪN NGƯỜI KHÁC SỬ DỤNG API TRỰC TUYẾN

Bạn chỉ cần gửi đường link Swagger UI cho bạn bè, giảng viên hoặc đối tác:
> `https://<địa_chỉ_ngrok_của_bạn>.ngrok-free.app/docs`

---

### Cách 1: Trải nghiệm trực tiếp trên Swagger UI (Trình duyệt)

1. Mở link Swagger UI trên trình duyệt: `https://<địa_chỉ_ngrok>.ngrok-free.app/docs`
2. **Xử lý màn hình cảnh báo của Ngrok Free (nếu xuất hiện):**
   - Khi truy cập bằng trình duyệt lần đầu, ngrok sẽ hiện một trang màn hình xanh: *"You are about to visit..."*.
   - Người dùng chỉ cần nhấn vào nút xanh **"Visit Site"** là giao diện Swagger UI tuyệt đẹp sẽ mở ra ngay lập tức.
3. **Thực hiện Test API:**
   - Tìm mục **`POST /api/v1/predict`** -> Bấm vào để mở rộng.
   - Nhấn nút **"Try it out"** ở góc phải.
   - Thay đổi câu mẫu trong ô Request Body:
     ```json
     {
       "sentence": "Hôm nay tôi rất hào hứng vì dự án đã hoàn thành vượt mức mong đợi!"
     }
     ```
   - Bấm nút **"Execute"** màu xanh dương lớn.
   - Kéo xuống xem kết quả JSON trả về:
     ```json
     {
       "status": "success",
       "latency_ms": 154.2,
       "data": {
         "input_text": "Hôm nay tôi rất hào hứng vì dự án đã hoàn thành vượt mức mong đợi!",
         "preprocessed_text": "hôm_nay tôi rất hào_hứng vì dự_án đã hoàn_thành vượt mức mong_đợi",
         "emotion": "Enjoyment",
         "confidence": 0.9612,
         "trust_delta": 2,
         "probabilities": {
           "Enjoyment": 0.9612,
           "Surprise": 0.0215,
           "Other": 0.0102,
           "Sadness": 0.0031,
           "Fear": 0.002,
           "Anger": 0.0012,
           "Disgust": 0.0008
         }
       }
     }
     ```

---

### Cách 2: Gọi API bằng cURL / Postman

> 💡 **MẸO QUAN TRỌNG:** Bản miễn phí của Ngrok chặn các request programmatic nếu không có header bỏ qua cảnh báo. Hãy luôn đính kèm header:  
> `ngrok-skip-browser-warning: 69420`

#### Lệnh cURL:
```bash
curl -X POST "https://<địa_chỉ_ngrok>.ngrok-free.app/api/v1/predict" \
     -H "Content-Type: application/json" \
     -H "ngrok-skip-browser-warning: 69420" \
     -d "{\"sentence\": \"Tôi cảm thấy sản phẩm này vô cùng thất vọng và bực mình!\"}"
```

#### Cấu hình trên Postman:
- **Method:** `POST`
- **URL:** `https://<địa_chỉ_ngrok>.ngrok-free.app/api/v1/predict`
- **Headers:**
  - `Content-Type`: `application/json`
  - `ngrok-skip-browser-warning`: `69420`
- **Body:** Chọn `raw` -> Chọn `JSON`:
  ```json
  {
    "sentence": "Dịch vụ của bạn làm tôi rất bất ngờ và hài lòng!"
  }
  ```

---

### Cách 3: Gọi API bằng Python

Người khác có thể viết một script Python đơn giản ở bất kỳ máy tính nào trên thế giới để gọi đến server của bạn:

```python
import requests

API_URL = "https://<địa_chỉ_ngrok>.ngrok-free.app/api/v1/predict"

headers = {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "69420"
}

payload = {
    "sentence": "Trời hôm nay âm u buồn quá, chẳng muốn làm gì cả"
}

response = requests.post(API_URL, json=payload, headers=headers)

if response.status_code == 200:
    data = response.json()["data"]
    print(f"Văn bản: {data['input_text']}")
    print(f"Cảm xúc: {data['emotion']} (Tự tin: {data['confidence']*100:.1f}%)")
    print(f"Điểm biến động tin cậy (Trust Delta): {data['trust_delta']}")
else:
    print(f"Lỗi {response.status_code}: {response.text}")
```

---

### Cách 4: Tích hợp vào Web Frontend (JavaScript)

Nếu bạn hoặc thành viên nhóm muốn tích hợp vào trang web (React, Vue, HTML/JS thuần):

```javascript
async function analyzeEmotion(text) {
  const url = "https://<địa_chỉ_ngrok>.ngrok-free.app/api/v1/predict";
  
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "69420"
      },
      body: JSON.stringify({ sentence: text })
    });
    
    const result = await response.json();
    console.log("Kết quả phân tích:", result);
    return result.data;
  } catch (error) {
    console.error("Lỗi gọi API:", error);
  }
}

// Gọi thử nghiệm
analyzeEmotion("Ứng dụng này thực sự rất tuyệt vời!");
```

---

## 7. CÁC LƯU Ý QUAN TRỌNG & XỬ LÝ LỖI

| Vấn đề | Nguyên nhân | Cách khắc phục |
| :--- | :--- | :--- |
| **Lỗi `ERR_NGROK_4018` hoặc yêu cầu Authtoken** | Ngrok bản mới bắt buộc phải có tài khoản miễn phí. | Đăng ký tài khoản tại `ngrok.com`, lấy authtoken và chạy lệnh `ngrok config add-authtoken <TOKEN>` hoặc truyền vào code `ngrok.set_auth_token(...)`. |
| **Response trả về trang HTML cảnh báo của ngrok thay vì JSON** | Ngrok hiển thị trang trung gian để chống lừa đảo (Anti-phishing). | Luôn truyền header `ngrok-skip-browser-warning: 69420` trong mọi request từ Code/Postman. |
| **Địa chỉ URL bị đổi sau khi chạy lại** | Bản Ngrok Free cấp subdomain ngẫu nhiên mỗi lần bật lại server. | Khi khởi động lại `server.py`, hãy copy URL mới hiển thị trên console và gửi lại cho người test. |
| **Tốc độ phản hồi (Latency) chậm ở câu đầu tiên** | Lần đầu tiên nạp Tensor vào bộ nhớ và khởi tạo tính toán GPU/CPU. | Từ câu thứ 2 trở đi, tốc độ phản hồi sẽ rất nhanh (thường dưới 100ms - 200ms). |
| **Báo lỗi Port 8000 đã được sử dụng** | Có một tiến trình Python hoặc server khác đang chiếm cổng 8000. | Đổi cổng trong file `server.py`: sửa `PORT = 8000` thành `PORT = 8080` hoặc `8888`. |
