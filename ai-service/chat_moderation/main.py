import os
import re
import sys
import logging
from typing import Optional, List
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("ai-service")

# 1. Danh từ điển Teencode & Hàm chuẩn hóa
TEENCODE_DICT = {
    "hp": "hạnh phúc",
    "đt": "điện thoại",
    "ko": "không",
    "k": "không",
    "dc": "được",
    "đc": "được",
    "vl": "vô lý",
    "đm": "chửi thề",
    "cc": "chửi thề",
    "vcl": "chửi thề",
    "clgt": "chửi thề",
    "dm": "chửi thề",
    "dcm": "chửi thề",
    "đkm": "chửi thề",
    "dkm": "chửi thề",
    "loz": "chửi thề",
    "lồn": "chửi thề",
    "cặc": "chửi thề",
    "buồi": "chửi thề"
}

LABEL_CONFIG = {
    "LABEL_0": {
        "category": "CLEAN",
        "name": "An toàn (Clean)",
        "is_flagged": False,
        "is_hate": False,
        "is_toxic": False,
        "action": "ALLOW",
        "warning": None
    },
    "LABEL_1": {
        "category": "OFFENSIVE",
        "name": "Xúc phạm/Độc hại (Offensive)",
        "is_flagged": True,
        "is_hate": False,
        "is_toxic": True,
        "action": "WARN",
        "warning": "Nội dung có thể chứa từ ngữ nhạy cảm, xúc phạm hoặc độc hại"
    },
    "LABEL_2": {
        "category": "HATE",
        "name": "Căm thù/Đe dọa (Hate Speech)",
        "is_flagged": True,
        "is_hate": True,
        "is_toxic": True,
        "action": "MASK",
        "warning": "Cảnh báo nghiêm trọng: Nội dung chứa ngôn từ căm thù hoặc kích động bạo lực"
    }
}

classifier = None
tokenizer_vi = None

def get_possible_model_paths() -> List[str]:
    env_path = os.getenv("MODEL_PATH")
    paths = []
    if env_path:
        paths.append(env_path)
    # Default candidate paths
    paths.extend([
        os.path.abspath(os.path.join(os.path.dirname(__file__), "model")),
        "/app/model",
        "D:/visua/.vscode/AI_proj/AI_Phat/final_model_export",
        r"D:\visua\.vscode\AI_proj\AI_Phat\final_model_export",
        "../../AI_proj/AI_Phat/final_model_export",
        "../AI_proj/AI_Phat/final_model_export"
    ])
    return paths

def load_ai_model():
    global classifier, tokenizer_vi
    try:
        from pyvi import ViTokenizer
        from transformers import pipeline
        tokenizer_vi = ViTokenizer
    except ImportError as e:
        logger.error(f"Thư viện cần thiết chưa được cài đặt: {e}")
        return False

    candidate_paths = get_possible_model_paths()
    selected_path = None
    for path in candidate_paths:
        if os.path.exists(path) and (
            os.path.exists(os.path.join(path, "model.safetensors")) or
            os.path.exists(os.path.join(path, "pytorch_model.bin"))
        ):
            selected_path = path
            break

    if not selected_path:
        logger.warning("KHÔNG TÌM THẤY MÔ HÌNH PHOBERT Ở CÁC ĐƯỜNG DẪN MẶC ĐỊNH:")
        for p in candidate_paths:
            logger.warning(f" - {p}")
        return False

    logger.info(f"Đang tải mô hình AI PhoBERT từ: {selected_path}...")
    try:
        classifier = pipeline("text-classification", model=selected_path, tokenizer=selected_path)
        logger.info(">>> Khởi tạo mô hình AI PhoBERT thành công! <<<")
        return True
    except Exception as e:
        logger.error(f"Lỗi khi load model: {e}", exc_info=True)
        return False

@asynccontextmanager
async def lifespan(app: FastAPI):
    load_ai_model()
    yield

app = FastAPI(
    title="Matching Social Network - AI Chat Moderation Service",
    version="1.0.0",
    description="Microservice đánh giá và kiểm duyệt nội dung tin nhắn phòng chống độc hại và thù ghét",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class EvaluateRequest(BaseModel):
    content: str = Field(..., description="Nội dung tin nhắn cần đánh giá", min_length=1)

class BatchEvaluateRequest(BaseModel):
    messages: List[str] = Field(..., description="Danh sách nội dung tin nhắn cần đánh giá")

class EvaluateResponse(BaseModel):
    label: str
    category: str
    label_name: str
    is_flagged: bool
    is_hate: bool
    is_toxic: bool
    score: float
    action: str
    warning: Optional[str]
    clean_text: Optional[str]

def clean_vietnamese_text(text: str) -> str:
    if not isinstance(text, str):
        return ""
    text = text.lower()
    text = re.sub(r'http\S+', '', text)
    text = re.sub(r'<.*?>', '', text)
    text = re.sub(r'[^\w\s]', ' ', text)
    words = [TEENCODE_DICT.get(w, w) for w in text.split()]
    text = " ".join(words)
    if tokenizer_vi:
        return tokenizer_vi.tokenize(text)
    return text

def perform_evaluation(raw_text: str) -> dict:
    if not raw_text or not raw_text.strip():
        config = LABEL_CONFIG["LABEL_0"]
        return {
            "label": "LABEL_0",
            "category": config["category"],
            "label_name": config["name"],
            "is_flagged": False,
            "is_hate": False,
            "is_toxic": False,
            "score": 1.0,
            "action": "ALLOW",
            "warning": None,
            "clean_text": ""
        }

    cleaned = clean_vietnamese_text(raw_text)

    if classifier is None:
        logger.warning("Classifier chưa sẵn sàng, trả về chế độ dự phòng an toàn.")
        config = LABEL_CONFIG["LABEL_0"]
        return {
            "label": "LABEL_0",
            "category": config["category"],
            "label_name": config["name"],
            "is_flagged": False,
            "is_hate": False,
            "is_toxic": False,
            "score": 1.0,
            "action": "ALLOW",
            "warning": None,
            "clean_text": cleaned
        }

    try:
        res = classifier(cleaned)[0]
        raw_label = res.get("label", "LABEL_0")
        score = float(res.get("score", 0.0))

        config = LABEL_CONFIG.get(raw_label, LABEL_CONFIG["LABEL_0"])

        return {
            "label": raw_label,
            "category": config["category"],
            "label_name": config["name"],
            "is_flagged": config["is_flagged"],
            "is_hate": config["is_hate"],
            "is_toxic": config["is_toxic"],
            "score": round(score, 4),
            "action": config["action"],
            "warning": config["warning"],
            "clean_text": cleaned
        }
    except Exception as e:
        logger.error(f"Lỗi khi đánh giá văn bản: {e}")
        config = LABEL_CONFIG["LABEL_0"]
        return {
            "label": "LABEL_0",
            "category": config["category"],
            "label_name": config["name"],
            "is_flagged": False,
            "is_hate": False,
            "is_toxic": False,
            "score": 0.0,
            "action": "ALLOW",
            "warning": None,
            "clean_text": cleaned
        }

@app.get("/health")
def health_check():
    return {
        "status": "UP",
        "service": "ai-moderation-service",
        "model_loaded": classifier is not None,
        "possible_paths": get_possible_model_paths()
    }

@app.post("/evaluate", response_model=EvaluateResponse)
def evaluate_message(req: EvaluateRequest):
    return perform_evaluation(req.content)

@app.post("/evaluate-batch")
def evaluate_batch_messages(req: BatchEvaluateRequest):
    return [perform_evaluation(m) for m in req.messages]

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 5001))
    host = os.getenv("HOST", "0.0.0.0")
    logger.info(f"Starting AI service on {host}:{port}...")
    uvicorn.run("main:app", host=host, port=port, reload=False)
