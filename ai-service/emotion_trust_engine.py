import os
import re
import time
import logging
from typing import Dict, List, Optional

logger = logging.getLogger("ai-service.emotion-trust")

# Trọng số điểm tin cậy biến thiên theo cảm xúc (chuẩn hóa chữ thường khớp config.json)
TRUST_DELTA_MAP: Dict[str, int] = {
    "enjoyment": 2,
    "sadness": -3,
    "anger": -10,
    "fear": -5,
    "surprise": 0,
    "disgust": -5,
    "other": 0,
}

DISPLAY_LABEL_MAP: Dict[str, str] = {
    "enjoyment": "Enjoyment",
    "sadness": "Sadness",
    "anger": "Anger",
    "fear": "Fear",
    "surprise": "Surprise",
    "disgust": "Disgust",
    "other": "Other",
}

EMOTION_VI_LABEL: Dict[str, str] = {
    "enjoyment": "Tích cực / Vui vẻ",
    "sadness": "Buồn bã",
    "anger": "Tức giận / Căng thẳng",
    "fear": "Lo lắng / Bất an",
    "surprise": "Ngạc nhiên",
    "disgust": "Khó chịu / Ác cảm",
    "other": "Trung tính",
}

# Từ điển dự phòng thông minh khi file model.safetensors đang chờ upload lên VPS
LEXICAL_KEYWORDS: Dict[str, List[str]] = {
    "enjoyment": [
        "vui", "hạnh phúc", "tuyệt", "thích", "yêu", "cảm ơn", "haha", "hihi",
        "dễ thương", "đáng yêu", "hào hứng", "ưng", "ngon", "đẹp", "tốt", "hay quá",
    ],
    "anger": [
        "tức", "bực", "ghét", "điên", "cáu", "tệ", "chửi", "vô lý", "rác",
        "cút", "biến", "khốn", "lừa đảo", "mất dạy", "ngu",
    ],
    "sadness": [
        "buồn", "chán", "cô đơn", "khóc", "tiếc", "thất vọng", "mệt mỏi", "tổn thương", "chia tay",
    ],
    "fear": [
        "sợ", "lo lắng", "hoang mang", "bất an", "run", "ngại", "áp lực", "hồi hộp",
    ],
    "disgust": [
        "kinh", "tởm", "ghê", "ớn", "gớm", "phản cảm", "dơ",
    ],
    "surprise": [
        "bất ngờ", "ngạc nhiên", "thật sao", "ủa", "ồ", "wow", "không ngờ",
    ],
}


def clean_emotion_text(text: str) -> str:
    text = str(text or "").strip().lower()
    text = re.sub(r"http\S+|www\.\S+", " ", text)
    text = re.sub(
        r"[^\w\sàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ_]",
        " ",
        text,
    )
    return re.sub(r"\s+", " ", text).strip()


class EmotionTrustEngine:
    def __init__(self) -> None:
        self.model = None
        self.tokenizer = None
        self.word_tokenize_fn = None
        self.device = "cpu"
        self.model_path: Optional[str] = None
        self.mode = "lexical_fallback"

    def candidate_paths(self) -> List[str]:
        base_dir = os.path.dirname(os.path.abspath(__file__))
        paths: List[str] = []
        env_path = os.getenv("EMOTION_MODEL_PATH")
        if env_path:
            paths.append(env_path)
        paths.extend([
            "/app/model_emotion_trust",
            os.path.join(base_dir, "model_emotion_trust"),
            os.path.join(base_dir, "emotion_trust", "outputs", "phobert_emotion_trust_v2", "final_model"),
            os.path.join(base_dir, "emotion_trust", "outputs", "phobert_emotion_trust_v2"),
        ])
        return paths

    def load(self) -> bool:
        try:
            from underthesea import word_tokenize
            self.word_tokenize_fn = lambda s: word_tokenize(s, format="text")
        except Exception:
            try:
                from pyvi import ViTokenizer
                self.word_tokenize_fn = ViTokenizer.tokenize
            except Exception:
                self.word_tokenize_fn = None

        selected = None
        for p in self.candidate_paths():
            if os.path.isdir(p) and (
                os.path.isfile(os.path.join(p, "model.safetensors"))
                or os.path.isfile(os.path.join(p, "pytorch_model.bin"))
            ):
                selected = p
                break

        if not selected:
            logger.info(
                "EmotionTrustEngine: Chưa có file weights (model.safetensors), kích hoạt chế độ lexical_fallback sẵn sàng."
            )
            self.mode = "lexical_fallback"
            return False

        try:
            import torch
            from transformers import AutoTokenizer, AutoModelForSequenceClassification

            self.device = "cuda" if torch.cuda.is_available() else "cpu"
            logger.info(f"Đang tải mô hình Emotion & Trust PhoBERT v2 từ: {selected} ({self.device})...")
            self.tokenizer = AutoTokenizer.from_pretrained(selected, use_fast=False)
            self.model = AutoModelForSequenceClassification.from_pretrained(selected).to(self.device)
            self.model.eval()
            self.model_path = selected
            self.mode = "phobert_v2"
            logger.info(">>> Khởi tạo Emotion & Trust PhoBERT v2 thành công! <<<")
            return True
        except Exception as exc:
            logger.error(f"Lỗi khi tải Emotion & Trust model, dùng fallback: {exc}")
            self.model = None
            self.mode = "lexical_fallback"
            return False

    def preprocess(self, text: str) -> str:
        cleaned = clean_emotion_text(text)
        if self.word_tokenize_fn and cleaned:
            try:
                return self.word_tokenize_fn(cleaned)
            except Exception:
                return cleaned
        return cleaned

    def _predict_fallback(self, raw_text: str, prep_text: str) -> dict:
        lowered = clean_emotion_text(raw_text)
        scores: Dict[str, float] = {k: 0.05 for k in TRUST_DELTA_MAP}
        scores["other"] = 0.35

        for emo, keywords in LEXICAL_KEYWORDS.items():
            hits = sum(1 for kw in keywords if re.search(rf"(?<!\w){re.escape(kw)}(?!\w)", lowered))
            if hits > 0:
                scores[emo] += 0.45 * hits

        total = sum(scores.values()) or 1.0
        probs = {DISPLAY_LABEL_MAP[k]: round(v / total, 4) for k, v in scores.items()}
        best_key = max(scores, key=lambda k: scores[k])
        confidence = round(scores[best_key] / total, 4)
        return {
            "input_text": raw_text,
            "preprocessed_text": prep_text,
            "emotion": DISPLAY_LABEL_MAP[best_key],
            "emotion_vi": EMOTION_VI_LABEL[best_key],
            "confidence": confidence,
            "trust_delta": TRUST_DELTA_MAP[best_key],
            "probabilities": probs,
            "mode": self.mode,
        }

    def predict(self, raw_text: str) -> dict:
        raw_text = str(raw_text or "")
        prep_text = self.preprocess(raw_text)
        if not raw_text.strip():
            return {
                "input_text": raw_text,
                "preprocessed_text": "",
                "emotion": "Other",
                "emotion_vi": EMOTION_VI_LABEL["other"],
                "confidence": 1.0,
                "trust_delta": 0,
                "probabilities": {DISPLAY_LABEL_MAP[k]: (1.0 if k == "other" else 0.0) for k in TRUST_DELTA_MAP},
                "mode": self.mode,
            }

        if self.model is None or self.tokenizer is None:
            # Thử hot-reload nhẹ nếu file weights vừa được chép vào thư mục
            for p in self.candidate_paths():
                if os.path.isdir(p) and (
                    os.path.isfile(os.path.join(p, "model.safetensors"))
                    or os.path.isfile(os.path.join(p, "pytorch_model.bin"))
                ):
                    self.load()
                    break

        if self.model is None or self.tokenizer is None:
            return self._predict_fallback(raw_text, prep_text)

        try:
            import torch
            import numpy as np

            inputs = self.tokenizer(
                prep_text,
                return_tensors="pt",
                truncation=True,
                max_length=256,
            )
            inputs = {k: v.to(self.device) for k, v in inputs.items()}
            with torch.no_grad():
                outputs = self.model(**inputs)
                probs_arr = torch.softmax(outputs.logits, dim=-1).cpu().numpy()[0]

            pred_id = int(np.argmax(probs_arr))
            raw_label = str(self.model.config.id2label[pred_id]).lower()
            norm_key = raw_label if raw_label in TRUST_DELTA_MAP else "other"
            confidence = round(float(probs_arr[pred_id]), 4)

            all_probs = {}
            for i in range(len(probs_arr)):
                lbl = str(self.model.config.id2label[i]).lower()
                disp = DISPLAY_LABEL_MAP.get(lbl, lbl.capitalize())
                all_probs[disp] = round(float(probs_arr[i]), 4)

            return {
                "input_text": raw_text,
                "preprocessed_text": prep_text,
                "emotion": DISPLAY_LABEL_MAP[norm_key],
                "emotion_vi": EMOTION_VI_LABEL[norm_key],
                "confidence": confidence,
                "trust_delta": TRUST_DELTA_MAP[norm_key],
                "probabilities": all_probs,
                "mode": "phobert_v2",
            }
        except Exception as exc:
            logger.error(f"Lỗi inference Emotion & Trust: {exc}")
            return self._predict_fallback(raw_text, prep_text)

    def predict_batch(self, sentences: List[str]) -> List[dict]:
        return [self.predict(s) for s in (sentences or [])]

    def status(self) -> dict:
        return {
            "loaded": self.model is not None,
            "mode": self.mode,
            "device": self.device,
            "model_path": self.model_path,
        }
