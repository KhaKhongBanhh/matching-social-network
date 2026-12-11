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
    # AUTHTOKEN NGROK: đọc từ biến môi trường NGROK_AUTHTOKEN (không ghi cứng
    # token vào mã nguồn để tránh lộ khi commit/push lên Git).
    #   PowerShell : $env:NGROK_AUTHTOKEN = "<TOKEN_CUA_BAN>"
    #   CMD        : set NGROK_AUTHTOKEN=<TOKEN_CUA_BAN>
    # Nếu không đặt biến này, pyngrok dùng token đã lưu qua lệnh
    # `ngrok config add-authtoken <TOKEN>` (nếu có).
    # --------------------------------------------------------------------------
    NGROK_AUTHTOKEN = os.getenv("NGROK_AUTHTOKEN")
    if NGROK_AUTHTOKEN:
        ngrok.set_auth_token(NGROK_AUTHTOKEN)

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