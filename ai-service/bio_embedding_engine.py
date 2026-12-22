import os
import re
import math
import hashlib
import logging
from pathlib import Path
from functools import lru_cache
from typing import List, Optional, Tuple

logger = logging.getLogger("ai-service.bio-embedding")

EMBEDDING_DIM = 384


def _normalize_vec(vec: List[float]) -> List[float]:
    norm = math.sqrt(sum(x * x for x in vec))
    if norm < 1e-12:
        return [0.0] * len(vec)
    return [x / norm for x in vec]


def _cosine(a: List[float], b: List[float]) -> float:
    if not a or not b:
        return 0.0
    n = min(len(a), len(b))
    dot = sum(a[i] * b[i] for i in range(n))
    return max(-1.0, min(1.0, float(dot)))


def _semantic_hash_embed(text: str, dim: int = EMBEDDING_DIM) -> List[float]:
    """
    Bộ mã hóa ngữ nghĩa tiếng Việt nhẹ (384 chiều, chuẩn hóa L2) sử dụng
    word unigrams + bigrams + character trigrams có trọng số, đảm bảo hoạt động
    tức thì ngay cả khi chưa tải file ONNX.
    """
    cleaned = re.sub(r"\s+", " ", str(text or "").lower().strip())
    if not cleaned:
        return [0.0] * dim

    words = re.findall(
        r"[a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]+",
        cleaned,
    )
    features: List[Tuple[str, float]] = []
    for w in words:
        if len(w) > 1:
            features.append((f"w:{w}", 2.0))
    for i in range(len(words) - 1):
        features.append((f"bg:{words[i]}_{words[i + 1]}", 2.8))
    compact = " ".join(words)
    for i in range(max(0, len(compact) - 2)):
        features.append((f"c3:{compact[i:i + 3]}", 0.6))

    vec = [0.0] * dim
    for token, weight in features:
        digest = hashlib.md5(token.encode("utf-8")).digest()
        idx1 = int.from_bytes(digest[0:2], "little") % dim
        sign1 = 1.0 if (digest[2] & 1) == 0 else -1.0
        idx2 = int.from_bytes(digest[4:6], "little") % dim
        sign2 = 1.0 if (digest[6] & 1) == 0 else -1.0
        vec[idx1] += sign1 * weight
        vec[idx2] += sign2 * (weight * 0.5)

    return _normalize_vec(vec)


class BioEmbeddingEngine:
    def __init__(self) -> None:
        self.onnx_session = None
        self.onnx_tokenizer = None
        self.onnx_inputs = set()
        self.mode = "semantic_ngram_fallback"
        self.model_path: Optional[str] = None
        self.dim = EMBEDDING_DIM

    def candidate_onnx_files(self) -> List[Path]:
        base = Path(__file__).resolve().parent
        candidates: List[Path] = []
        env_file = os.getenv("E5_ONNX_MODEL_FILE")
        if env_file:
            candidates.append(Path(env_file))
        env_dir = os.getenv("E5_MODEL_DIR")
        if env_dir:
            candidates.append(Path(env_dir) / "model_quantized.onnx")
            candidates.append(Path(env_dir) / "model.onnx")
        candidates.extend([
            Path("/app/model_e5/model_quantized.onnx"),
            Path("/app/model_e5/model.onnx"),
            base / "model_e5" / "model_quantized.onnx",
            base / "model_e5" / "model.onnx",
            base / "matching_bio" / "model" / "model.onnx",
        ])
        return candidates

    def _try_auto_download_onnx(self) -> Optional[Path]:
        if os.getenv("AUTO_DOWNLOAD_E5_ONNX", "false").lower() not in ("1", "true", "yes"):
            return None
        target_dir = Path(os.getenv("E5_MODEL_DIR", "/app/model_e5"))
        try:
            import urllib.request

            target_dir.mkdir(parents=True, exist_ok=True)
            onnx_target = target_dir / "model_quantized.onnx"
            tok_target = target_dir / "tokenizer.json"
            base_url = "https://huggingface.co/Xenova/multilingual-e5-small/resolve/main"
            if not tok_target.is_file():
                logger.info("Đang tải tokenizer.json cho Multilingual-E5-Small...")
                urllib.request.urlretrieve(f"{base_url}/tokenizer.json", str(tok_target))
            if not onnx_target.is_file():
                logger.info("Đang tải model_quantized.onnx (~118MB) cho Multilingual-E5-Small...")
                urllib.request.urlretrieve(f"{base_url}/onnx/model_quantized.onnx", str(onnx_target))
            return onnx_target
        except Exception as exc:
            logger.warning(f"Không thể tự tải E5 ONNX (sẽ dùng semantic_ngram_fallback): {exc}")
            return None

    def load(self) -> bool:
        selected: Optional[Path] = None
        for f in self.candidate_onnx_files():
            if f.is_file() and f.with_name("tokenizer.json").is_file():
                selected = f
                break

        if selected is None:
            selected = self._try_auto_download_onnx()

        if selected is None or not selected.is_file():
            logger.info("BioEmbeddingEngine: Sử dụng semantic_ngram_fallback (384-dim).")
            self.mode = "semantic_ngram_fallback"
            return False

        try:
            import onnxruntime as ort
            from tokenizers import Tokenizer

            tok = Tokenizer.from_file(str(selected.with_name("tokenizer.json")))
            tok.enable_truncation(max_length=256)
            tok.enable_padding(pad_id=1, pad_token="<pad>")
            opts = ort.SessionOptions()
            opts.intra_op_num_threads = 2
            opts.inter_op_num_threads = 1
            sess = ort.InferenceSession(str(selected), opts, providers=["CPUExecutionProvider"])
            self.onnx_tokenizer = tok
            self.onnx_session = sess
            self.onnx_inputs = {item.name for item in sess.get_inputs()}
            self.model_path = str(selected)
            self.mode = "multilingual_e5_onnx"
            # Xác định số chiều thực tế
            sample = self._encode_onnx("xin chào")
            self.dim = len(sample)
            logger.info(f">>> Khởi tạo Multilingual-E5 ONNX ({self.dim}-dim) thành công từ {selected}! <<<")
            return True
        except Exception as exc:
            logger.warning(f"Không thể khởi tạo ONNX Runtime cho E5, dùng fallback: {exc}")
            self.onnx_session = None
            self.mode = "semantic_ngram_fallback"
            return False

    def _encode_onnx(self, text: str) -> List[float]:
        import numpy as np

        token = self.onnx_tokenizer.encode("query: " + str(text or "").strip())
        mask = np.asarray([token.attention_mask], dtype=np.int64)
        inputs = {
            "input_ids": np.asarray([token.ids], dtype=np.int64),
            "attention_mask": mask,
            "token_type_ids": np.asarray([token.type_ids], dtype=np.int64),
        }
        hidden, *_ = self.onnx_session.run(None, {k: inputs[k] for k in self.onnx_inputs if k in inputs})
        denom = max(float(mask.sum()), 1.0)
        pooled = (hidden * mask[..., None]).sum(axis=1)[0] / denom
        norm = float(np.linalg.norm(pooled))
        if norm < 1e-12:
            return [0.0] * int(pooled.shape[0])
        return [round(float(x / norm), 6) for x in pooled]

    @lru_cache(maxsize=1024)
    def embed(self, text: str) -> Tuple[float, ...]:
        cleaned = str(text or "").strip()[:1200]
        if not cleaned:
            return tuple([0.0] * self.dim)
        if self.onnx_session is not None and self.onnx_tokenizer is not None:
            try:
                return tuple(self._encode_onnx(cleaned))
            except Exception as exc:
                logger.warning(f"ONNX encode lỗi, fallback: {exc}")
        return tuple(round(x, 6) for x in _semantic_hash_embed(cleaned, self.dim))

    def embed_list(self, text: str) -> List[float]:
        return list(self.embed(text))

    def similarity(self, text_a: str, text_b: str) -> float:
        if not str(text_a or "").strip() or not str(text_b or "").strip():
            return 0.0
        va = self.embed(text_a)
        vb = self.embed(text_b)
        raw = _cosine(list(va), list(vb))
        # Chuẩn hóa về thang [0.0, 1.0] dễ diễn giải
        if self.mode == "multilingual_e5_onnx":
            # E5 cosine thường nằm trong [0.70, 0.96] -> dãn tuyến tính nhẹ về [0, 1]
            return round(max(0.0, min(1.0, (raw - 0.65) / 0.32)), 4)
        return round(max(0.0, min(1.0, (raw + 0.15) / 0.85)), 4)

    def score_candidates(self, viewer: str, candidates: List[str]) -> List[float]:
        v_vec = list(self.embed(viewer))
        scores = []
        for cand in (candidates or []):
            c_vec = list(self.embed(cand))
            scores.append(round(_cosine(v_vec, c_vec), 4))
        return scores

    def status(self) -> dict:
        return {
            "loaded": self.onnx_session is not None,
            "mode": self.mode,
            "dimension": self.dim,
            "model_path": self.model_path,
        }
