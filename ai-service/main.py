import os
import re
import time
import logging
from typing import Any, Dict, List, Optional
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from emotion_trust_engine import EmotionTrustEngine
from bio_embedding_engine import BioEmbeddingEngine
from neo4j_graph import Neo4jGraphClient
from rag_engine import HybridGraphRagEngine

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("ai-service")

# ==============================================================================
# MODEL 1: CHAT MODERATION (PHOBERT TOXICITY & HATE SPEECH)
# ==============================================================================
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
    "buồi": "chửi thề",
}

LABEL_CONFIG = {
    "LABEL_0": {
        "category": "CLEAN",
        "name": "An toàn (Clean)",
        "is_flagged": False,
        "is_hate": False,
        "is_toxic": False,
        "action": "ALLOW",
        "warning": None,
    },
    "LABEL_1": {
        "category": "OFFENSIVE",
        "name": "Xúc phạm/Độc hại (Offensive)",
        "is_flagged": True,
        "is_hate": False,
        "is_toxic": True,
        "action": "WARN",
        "warning": "Nội dung có thể chứa từ ngữ nhạy cảm, xúc phạm hoặc độc hại",
    },
    "LABEL_2": {
        "category": "HATE",
        "name": "Căm thù/Đe dọa (Hate Speech)",
        "is_flagged": True,
        "is_hate": True,
        "is_toxic": True,
        "action": "MASK",
        "warning": "Cảnh báo nghiêm trọng: Nội dung chứa ngôn từ căm thù hoặc kích động bạo lực",
    },
}

classifier = None
tokenizer_vi = None

# Khởi tạo các Engine cho Model 2, Model 3, Neo4j và Hybrid GraphRAG
emotion_engine = EmotionTrustEngine()
bio_engine = BioEmbeddingEngine()
neo4j_client = Neo4jGraphClient()
rag_engine = HybridGraphRagEngine(bio_engine=bio_engine, graph_client=neo4j_client)


def get_possible_model_paths() -> List[str]:
    env_path = os.getenv("MODEL_PATH")
    paths = []
    if env_path:
        paths.append(env_path)
    paths.extend([
        os.path.abspath(os.path.join(os.path.dirname(__file__), "model")),
        os.path.abspath(os.path.join(os.path.dirname(__file__), "chat_moderation", "model")),
        "/app/model",
        "D:/visua/.vscode/AI_proj/AI_Phat/final_model_export",
        r"D:\visua\.vscode\AI_proj\AI_Phat\final_model_export",
        "../../AI_proj/AI_Phat/final_model_export",
        "../AI_proj/AI_Phat/final_model_export",
    ])
    return paths


def load_ai_model() -> bool:
    global classifier, tokenizer_vi
    try:
        from pyvi import ViTokenizer
        from transformers import pipeline
        tokenizer_vi = ViTokenizer
    except ImportError as exc:
        logger.error(f"Thư viện cần thiết chưa được cài đặt: {exc}")
        return False

    candidate_paths = get_possible_model_paths()
    selected_path = None
    for path in candidate_paths:
        if os.path.exists(path) and (
            os.path.exists(os.path.join(path, "model.safetensors"))
            or os.path.exists(os.path.join(path, "pytorch_model.bin"))
        ):
            selected_path = path
            break

    if not selected_path:
        logger.warning("KHÔNG TÌM THẤY MÔ HÌNH PHOBERT CHAT MODERATION Ở ĐƯỜNG DẪN MẶC ĐỊNH.")
        return False

    logger.info(f"Đang tải mô hình AI PhoBERT Chat Moderation từ: {selected_path}...")
    try:
        classifier = pipeline("text-classification", model=selected_path, tokenizer=selected_path)
        logger.info(">>> Khởi tạo mô hình AI PhoBERT Chat Moderation thành công! <<<")
        return True
    except Exception as exc:
        logger.error(f"Lỗi khi load model Chat Moderation: {exc}", exc_info=True)
        return False


@asynccontextmanager
async def lifespan(app: FastAPI):
    load_ai_model()
    emotion_engine.load()
    bio_engine.load()
    neo4j_client.connect()
    yield
    neo4j_client.close()


app = FastAPI(
    title="Matching Social Network - Unified AI & Hybrid GraphRAG Hub",
    version="2.0.0",
    description="Unified AI Microservice: (1) PhoBERT Chat Moderation, (2) PhoBERT Emotion & Trust, (3) E5 Bio Embedding, (4) Neo4j Hybrid GraphRAG",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==============================================================================
# SCHEMAS
# ==============================================================================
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


class EmotionPredictRequest(BaseModel):
    sentence: str = Field(..., min_length=1, description="Câu tiếng Việt cần phân tích cảm xúc & độ tin cậy")


class EmotionBatchRequest(BaseModel):
    sentences: List[str] = Field(..., description="Danh sách các câu tiếng Việt")


class BioEmbedRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)


class BioScoreRequest(BaseModel):
    viewer: str = Field(..., min_length=1, max_length=2000)
    candidates: List[str] = Field(..., min_length=1, max_length=30)


class ChatInteractionRequest(BaseModel):
    sender_id: str = Field(..., min_length=1)
    recipient_id: Optional[str] = None
    sender_name: Optional[str] = None
    content: str = Field(..., min_length=1)
    is_flagged: bool = False
    moderation_category: str = "CLEAN"


class RagPairRequest(BaseModel):
    viewer_id: str = Field(..., min_length=1)
    candidate_id: str = Field(..., min_length=1)
    viewer_name: Optional[str] = None
    candidate_name: Optional[str] = None
    viewer_bio: Optional[str] = None
    candidate_bio: Optional[str] = None
    viewer_interests: Optional[List[str]] = None
    candidate_interests: Optional[List[str]] = None
    shared_interests: Optional[List[str]] = None
    mutual_friends: Optional[List[str]] = None
    viewer_city: Optional[str] = None
    candidate_city: Optional[str] = None
    viewer_goal: Optional[str] = None
    candidate_goal: Optional[str] = None


class RagRecommendRequest(BaseModel):
    viewer_id: str = Field(..., min_length=1)
    limit: int = Field(default=6, ge=1, le=20)


# ==============================================================================
# MODEL 1 HELPERS
# ==============================================================================
def clean_vietnamese_text(text: str) -> str:
    if not isinstance(text, str):
        return ""
    text = text.lower()
    text = re.sub(r"http\S+", "", text)
    text = re.sub(r"<.*?>", "", text)
    text = re.sub(r"[^\w\s]", " ", text)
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
            "clean_text": "",
        }

    cleaned = clean_vietnamese_text(raw_text)

    if classifier is None:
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
            "clean_text": cleaned,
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
            "clean_text": cleaned,
        }
    except Exception as exc:
        logger.error(f"Lỗi khi đánh giá văn bản: {exc}")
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
            "clean_text": cleaned,
        }


# ==============================================================================
# ENDPOINTS: HEALTH & MODEL 1 (CHAT MODERATION)
# ==============================================================================
@app.get("/health")
def health_check():
    return {
        "status": "UP",
        "service": "ai-unified-hub",
        "model_loaded": classifier is not None,
        "models": {
            "chat_moderation": {"loaded": classifier is not None},
            "emotion_trust": emotion_engine.status(),
            "matching_bio": bio_engine.status(),
        },
        "graph_rag": rag_engine.status(),
        "possible_paths": get_possible_model_paths(),
    }


@app.post("/evaluate", response_model=EvaluateResponse, tags=["1. Chat Moderation"])
def evaluate_message(req: EvaluateRequest):
    return perform_evaluation(req.content)


@app.post("/evaluate-batch", tags=["1. Chat Moderation"])
def evaluate_batch_messages(req: BatchEvaluateRequest):
    return [perform_evaluation(m) for m in req.messages]


# ==============================================================================
# ENDPOINTS: MODEL 2 (EMOTION & TRUST SCORING)
# ==============================================================================
@app.post("/emotion-trust/predict", tags=["2. Emotion & Trust"])
@app.post("/api/v1/predict", tags=["2. Emotion & Trust"])
def predict_emotion_single(req: EmotionPredictRequest):
    if not req.sentence.strip():
        raise HTTPException(status_code=400, detail="Sentence không được để trống!")
    start = time.time()
    result = emotion_engine.predict(req.sentence)
    return {
        "status": "success",
        "latency_ms": round((time.time() - start) * 1000, 2),
        "data": result,
    }


@app.post("/emotion-trust/batch", tags=["2. Emotion & Trust"])
@app.post("/api/v1/predict/batch", tags=["2. Emotion & Trust"])
def predict_emotion_batch(req: EmotionBatchRequest):
    if not req.sentences:
        raise HTTPException(status_code=400, detail="Danh sách sentences không được rỗng!")
    start = time.time()
    results = emotion_engine.predict_batch(req.sentences)
    return {
        "status": "success",
        "latency_ms": round((time.time() - start) * 1000, 2),
        "total_items": len(results),
        "data": results,
    }


# ==============================================================================
# ENDPOINTS: MODEL 3 (MATCHING BIO EMBEDDING - E5)
# ==============================================================================
@app.post("/matching-bio/embed", tags=["3. Matching Bio E5"])
def embed_bio(req: BioEmbedRequest):
    vec = bio_engine.embed_list(req.text)
    return {
        "dimension": len(vec),
        "mode": bio_engine.mode,
        "embedding": vec,
    }


@app.post("/matching-bio/score", tags=["3. Matching Bio E5"])
@app.post("/score", tags=["3. Matching Bio E5"])
def score_bio_candidates(req: BioScoreRequest):
    scores = bio_engine.score_candidates(req.viewer, req.candidates)
    return {
        "mode": bio_engine.mode,
        "scores": scores,
    }


# ==============================================================================
# ENDPOINTS: NEO4J GRAPH & HYBRID GRAPHRAG
# ==============================================================================
@app.get("/graph/summary", tags=["4. Neo4j & Hybrid GraphRAG"])
def get_graph_summary():
    return neo4j_client.get_summary()


@app.post("/graph/interaction", tags=["4. Neo4j & Hybrid GraphRAG"])
def record_interaction(req: ChatInteractionRequest):
    emo_result = emotion_engine.predict(req.content)
    graph_updated = neo4j_client.record_chat_interaction(
        sender_id=req.sender_id,
        recipient_id=req.recipient_id,
        sender_name=req.sender_name,
        emotion=emo_result["emotion"],
        trust_delta=emo_result["trust_delta"],
        is_flagged=req.is_flagged,
        moderation_category=req.moderation_category,
    )
    return {
        "status": "success",
        "emotion": emo_result,
        "neo4j": graph_updated,
    }


class DiscoveryBatch(BaseModel):
    pairs: List[RagPairRequest] = Field(..., min_length=1, max_length=32)


@app.post("/rag/discovery-scores", include_in_schema=False)
def discovery_scores(req: DiscoveryBatch):
    # Same inputs as the card. Never send a candidate pool to Gemini.
    scores = {}
    for pair in req.pairs:
        ctx = rag_engine._merge_context(
            pair.viewer_id, pair.candidate_id, pair.model_dump(exclude_none=True)
        )
        scores[pair.candidate_id] = rag_engine.compute_hybrid_scores(ctx)["hybrid_score"]
    return scores


@app.post("/rag/insight", tags=["4. Neo4j & Hybrid GraphRAG"])
def generate_rag_insight(req: RagPairRequest):
    fallback: Dict[str, Any] = req.model_dump(exclude_none=True)
    return rag_engine.generate_pair_insight(
        viewer_id=req.viewer_id,
        candidate_id=req.candidate_id,
        fallback_payload=fallback,
    )


@app.post("/rag/icebreakers", tags=["4. Neo4j & Hybrid GraphRAG"])
def generate_rag_icebreakers(req: RagPairRequest):
    fallback: Dict[str, Any] = req.model_dump(exclude_none=True)
    insight = rag_engine.generate_pair_insight(
        viewer_id=req.viewer_id,
        candidate_id=req.candidate_id,
        fallback_payload=fallback,
    )
    return {
        "viewer_id": req.viewer_id,
        "candidate_id": req.candidate_id,
        "candidate_name": insight["candidate_name"],
        "scores": insight["scores"],
        "summary": insight["summary"],
        "shared_interests": insight["graph_facts"]["shared_interests"],
        "icebreakers": insight["icebreakers"],
        "generator": insight["generator"],
    }


@app.post("/rag/recommend", tags=["4. Neo4j & Hybrid GraphRAG"])
def recommend_rag_candidates(req: RagRecommendRequest):
    items = rag_engine.recommend_for_viewer(viewer_id=req.viewer_id, limit=req.limit)
    return {
        "viewer_id": req.viewer_id,
        "count": len(items),
        "items": items,
    }


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", 5001))
    host = os.getenv("HOST", "0.0.0.0")
    logger.info(f"Starting Unified AI & GraphRAG Hub on {host}:{port}...")
    uvicorn.run("main:app", host=host, port=port, reload=False)
