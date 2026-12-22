import os
import json
import logging
import time
import re
import urllib.request
import urllib.error
from typing import Any, Dict, List, Optional

from bio_embedding_engine import BioEmbeddingEngine
from neo4j_graph import Neo4jGraphClient

logger = logging.getLogger("ai-service.rag")

INTEREST_ICEBREAKER_TEMPLATES: Dict[str, str] = {
    "Cà phê": "Mình thấy bạn cũng mê cà phê! Cuối tuần bạn hay ngồi quán yên tĩnh đọc sách hay quán rooftop ngắm phố vậy?",
    "Du lịch": "Chào bạn! Thấy bạn thích du lịch, chuyến đi gần đây nhất khiến bạn nhớ mãi là ở đâu thế?",
    "Lập trình": "Ồ đồng đạo công nghệ đây rồi! Dạo này bạn đang làm dự án gì thú vị không?",
    "Nhiếp ảnh": "Mình thấy chúng ta cùng thích nhiếp ảnh! Bạn thích chụp phong cảnh, đường phố hay chân dung hơn?",
    "Âm nhạc": "Thấy hai đứa cùng gu âm nhạc nè, bài hát nào bạn đang nghe đi nghe lại nhiều nhất tuần này vậy?",
    "Ẩm thực": "Chào người cùng đam mê ẩm thực! Nếu hôm nay đi ăn món ngon nhất quanh đây thì bạn sẽ gợi ý món gì?",
    "Thể thao": "Mình thấy bạn cũng thích thể thao, bạn hay tập buổi sáng hay sau giờ làm để nạp lại năng lượng?",
    "Đọc sách": "Gặp được người cùng thích đọc sách vui ghê! Cuốn sách nào bạn tâm đắc nhất gần đây vậy?",
    "Phim ảnh": "Hai đứa mình cùng mê phim nè! Bạn thích ra rạp xem phim hành động, tâm lý hay cày series ở nhà hơn?",
    "Chạy bộ": "Thấy bạn cũng thích chạy bộ! Cung đường chạy yêu thích của bạn thường là ở đâu thế?",
    "Thú cưng": "Chào bạn! Bạn là team mê mèo hay mê cún vậy?",
    "Nấu ăn": "Thấy bạn thích nấu ăn ấn tượng quá, món tủ mà bạn tự tin nhất là món gì thế?",
}


def compute_graph_affinity(ctx: Dict[str, Any]) -> float:
    """Tính điểm gắn kết đồ thị [0.0 -> 1.0] từ Neo4j multi-hop features."""
    if not ctx:
        return 0.35
    shared_interests = len(ctx.get("shared_interests") or [])
    mutual_friends = len(ctx.get("mutual_friends") or [])
    same_city = bool(
        ctx.get("viewer_city")
        and ctx.get("candidate_city")
        and ctx.get("viewer_city") == ctx.get("candidate_city")
    )
    same_goal = bool(
        ctx.get("viewer_goal")
        and ctx.get("candidate_goal")
        and ctx.get("viewer_goal") == ctx.get("candidate_goal")
    )
    shared_tags = len(ctx.get("shared_hashtags") or [])
    hops = ctx.get("social_hops")

    raw = (
        min(shared_interests, 4) * 0.14
        + min(mutual_friends, 3) * 0.11
        + (0.16 if same_city else 0.0)
        + (0.18 if same_goal else 0.0)
        + min(shared_tags, 3) * 0.05
        + (0.10 if isinstance(hops, int) and hops <= 2 else (0.05 if isinstance(hops, int) and hops == 3 else 0.0))
    )
    return round(max(0.15, min(1.0, raw)), 4)


def trust_tier(score: float) -> str:
    if score >= 88:
        return "Rất đáng tin cậy"
    if score >= 75:
        return "Giao tiếp tích cực"
    if score >= 60:
        return "Mức tin cậy ổn định"
    return "Cần tìm hiểu thêm"


class HybridGraphRagEngine:
    """
    Hybrid GraphRAG kết hợp:
    - Model 3 (Multilingual-E5 Bio Embedding Similarity)
    - Neo4j Multi-hop Social & Interest Graph
    - Model 2 (PhoBERT Emotion & Trust Score)
    - Model 1 (PhoBERT Toxicity / Safety Guardrail)
    - Gemini LLM Generation + Vietnamese Graph-Grounded Fallback
    """

    def __init__(self, bio_engine: BioEmbeddingEngine, graph_client: Neo4jGraphClient) -> None:
        self.bio_engine = bio_engine
        self.graph = graph_client
        configured = os.getenv("GEMINI_MODEL", "").strip().removeprefix("models/")
        # The two 2.5 IDs returned 404 for generateContent on this deployment.
        if configured in {"gemini-2.5-flash", "gemini-2.5-flash-lite"}:
            configured = ""
        self.gemini_model = configured or "gemini-flash-lite-latest"
        self._cooldown = {}

    def _gemini_key(self) -> str:
        return (os.getenv("GEMINI_API_KEY") or "").strip()

    def _call_gemini_json(self, system_prompt: str, user_prompt: str, timeout: float = 9.0) -> Optional[dict]:
        api_key = self._gemini_key()
        if not api_key:
            return None

        payload = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {
                "temperature": 0.4,
                "maxOutputTokens": 1024,
                "responseMimeType": "application/json",
            },
        }
        deadline = time.monotonic() + timeout
        models = dict.fromkeys([self.gemini_model, "gemini-flash-lite-latest", "gemini-flash-latest"])
        for model in models:
            if not re.fullmatch(r"gemini-[a-zA-Z0-9.-]+", model):
                continue
            now = time.monotonic()
            if now < self._cooldown.get(model, 0) or deadline - now < 0.3:
                continue
            req = urllib.request.Request(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                data=json.dumps(payload).encode(),
                headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=min(5, deadline - now)) as resp:
                    body = json.load(resp)
                parts = body["candidates"][0]["content"]["parts"]
                result = json.loads("".join(p.get("text", "") for p in parts if not p.get("thought")))
                if (isinstance(result, dict) and isinstance(result.get("summary"), str)
                        and result["summary"].strip() and isinstance(result.get("icebreakers"), list)
                        and len([x for x in result["icebreakers"] if isinstance(x, str) and x.strip()]) >= 2):
                    result["icebreakers"] = [x for x in result["icebreakers"] if isinstance(x, str) and x.strip()]
                    return result
                raise ValueError("invalid content")
            except urllib.error.HTTPError as exc:
                logger.warning("Gemini %s HTTP %d", model, exc.code)
                self._cooldown[model] = time.monotonic() + (3600 if exc.code == 404 else 30)
                if exc.code not in (404, 500, 502, 503, 504):
                    break
            except (OSError, ValueError, KeyError, IndexError, TypeError, AttributeError) as exc:
                logger.warning("Gemini %s unavailable (%s)", model, type(exc).__name__)
                self._cooldown[model] = time.monotonic() + 15
        return None

    def _merge_context(
        self,
        viewer_id: str,
        candidate_id: str,
        fallback_payload: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        fallback_payload = fallback_payload or {}
        graph_ctx = self.graph.get_pair_context(viewer_id, candidate_id) or {}

        shared_interests = list(
            dict.fromkeys(
                (graph_ctx.get("shared_interests") or [])
                + (fallback_payload.get("shared_interests") or [])
            )
        )
        candidate_interests = list(
            dict.fromkeys(
                (graph_ctx.get("candidate_interests") or [])
                + (fallback_payload.get("candidate_interests") or [])
            )
        )
        viewer_interests = list(
            dict.fromkeys(
                (graph_ctx.get("viewer_interests") or [])
                + (fallback_payload.get("viewer_interests") or [])
            )
        )
        if not shared_interests and viewer_interests and candidate_interests:
            v_set = {s.lower(): s for s in viewer_interests}
            shared_interests = [c for c in candidate_interests if c.lower() in v_set]

        mutual_friends = graph_ctx.get("mutual_friends") or fallback_payload.get("mutual_friends") or []

        return {
            "viewer_id": viewer_id,
            "candidate_id": candidate_id,
            "viewer_name": graph_ctx.get("viewer_name") or fallback_payload.get("viewer_name") or "Bạn",
            "candidate_name": graph_ctx.get("candidate_name") or fallback_payload.get("candidate_name") or "Người ấy",
            "viewer_bio": graph_ctx.get("viewer_bio") or fallback_payload.get("viewer_bio") or "",
            "candidate_bio": graph_ctx.get("candidate_bio") or fallback_payload.get("candidate_bio") or "",
            "trust_score": int(round(float(graph_ctx.get("trust_score") or fallback_payload.get("trust_score") or 86))),
            "toxicity_count": int(graph_ctx.get("toxicity_count") or fallback_payload.get("toxicity_count") or 0),
            "shared_interests": [x for x in shared_interests if x],
            "candidate_interests": [x for x in candidate_interests if x],
            "viewer_interests": [x for x in viewer_interests if x],
            "mutual_friends": [x for x in mutual_friends if x],
            "viewer_city": graph_ctx.get("viewer_city") or fallback_payload.get("viewer_city"),
            "candidate_city": graph_ctx.get("candidate_city") or fallback_payload.get("candidate_city"),
            "viewer_goal": graph_ctx.get("viewer_goal") or fallback_payload.get("viewer_goal"),
            "candidate_goal": graph_ctx.get("candidate_goal") or fallback_payload.get("candidate_goal"),
            "shared_hashtags": [x for x in (graph_ctx.get("shared_hashtags") or []) if x],
            "social_hops": graph_ctx.get("social_hops"),
            "from_neo4j": bool(graph_ctx),
        }

    def compute_hybrid_scores(self, ctx: Dict[str, Any]) -> Dict[str, Any]:
        v_text = f"{ctx.get('viewer_bio', '')} {' '.join(ctx.get('viewer_interests') or [])}".strip()
        c_text = f"{ctx.get('candidate_bio', '')} {' '.join(ctx.get('candidate_interests') or [])}".strip()

        bio_sim = self.bio_engine.similarity(v_text, c_text) if (v_text and c_text) else 0.52
        graph_aff = compute_graph_affinity(ctx)
        trust_norm = max(0.0, min(1.0, float(ctx.get("trust_score", 86)) / 100.0))
        tox_penalty = min(0.35, int(ctx.get("toxicity_count", 0)) * 0.08)

        final_norm = max(
            0.15,
            min(
                0.99,
                0.40 * bio_sim + 0.35 * graph_aff + 0.25 * trust_norm - tox_penalty,
            ),
        )
        return {
            "hybrid_score": int(round(final_norm * 100)),
            "bio_similarity": int(round(bio_sim * 100)),
            "graph_affinity": int(round(graph_aff * 100)),
            "trust_score": int(ctx.get("trust_score", 86)),
            "trust_badge": trust_tier(float(ctx.get("trust_score", 86))),
            "safety_verified": int(ctx.get("toxicity_count", 0)) == 0,
        }

    def _build_local_explanation_and_icebreakers(
        self, ctx: Dict[str, Any], scores: Dict[str, Any]
    ) -> Dict[str, Any]:
        name = ctx.get("candidate_name") or "Người ấy"
        shared = ctx.get("shared_interests") or []
        cand_interests = ctx.get("candidate_interests") or []
        mutuals = ctx.get("mutual_friends") or []
        same_city = (
            ctx.get("viewer_city")
            and ctx.get("candidate_city")
            and ctx.get("viewer_city") == ctx.get("candidate_city")
        )
        same_goal = (
            ctx.get("viewer_goal")
            and ctx.get("candidate_goal")
            and ctx.get("viewer_goal") == ctx.get("candidate_goal")
        )
        tags = ctx.get("shared_hashtags") or []

        highlights: List[str] = []
        if shared:
            highlights.append(f"Cùng yêu thích {', '.join(shared[:3])}")
        elif cand_interests:
            highlights.append(f"Nổi bật với sở thích {', '.join(cand_interests[:2])}")

        if same_goal:
            highlights.append(f"Chung định hướng \"{ctx['candidate_goal']}\"")
        elif ctx.get("candidate_goal"):
            highlights.append(f"Đang tìm kiếm \"{ctx['candidate_goal']}\"")

        if same_city:
            highlights.append(f"Cùng ở {ctx['candidate_city']}")
        elif ctx.get("candidate_city"):
            highlights.append(f"Đang sống tại {ctx['candidate_city']}")

        if mutuals:
            highlights.append(f"Có {len(mutuals)} bạn chung trên đồ thị ({mutuals[0]})")
        elif tags:
            highlights.append(f"Cùng quan tâm chủ đề {', '.join(tags[:2])}")

        highlights.append(f"Độ tin cậy AI đạt {scores['trust_score']}/100 ({scores['trust_badge']})")

        # Tóm tắt tự nhiên
        parts = []
        if shared:
            parts.append(f"hai bạn có điểm chạm sở thích về {', '.join(shared[:2])}")
        if same_city:
            parts.append(f"đều ở {ctx['candidate_city']}")
        if same_goal:
            parts.append(f"cùng hướng tới {ctx['candidate_goal'].lower()}")
        if mutuals:
            parts.append(f"kết nối gần qua {len(mutuals)} người bạn chung")

        if parts:
            summary = (
                f"Đồ thị Neo4j & E5 ghi nhận mức độ tương hợp {scores['hybrid_score']}%: "
                + ", ".join(parts)
                + f", kết hợp chỉ số giao tiếp tích cực ({scores['trust_score']}/100)."
            )
        else:
            summary = (
                f"Phân tích ngữ nghĩa E5 & Neo4j đánh giá {name} có phong cách giới thiệu hài hòa với bạn "
                f"(độ tương hợp {scores['hybrid_score']}%) và lịch sử giao tiếp an toàn, tích cực ({scores['trust_score']}/100)."
            )

        # 3 câu mở đầu cá nhân hóa
        icebreakers: List[str] = []
        focus_interests = shared + [i for i in cand_interests if i not in shared]
        for interest in focus_interests:
            if interest in INTEREST_ICEBREAKER_TEMPLATES and len(icebreakers) < 2:
                icebreakers.append(INTEREST_ICEBREAKER_TEMPLATES[interest])

        if same_city and len(icebreakers) < 3:
            icebreakers.append(
                f"Chào {name}! Thấy tụi mình cùng ở {ctx['candidate_city']}, cuối tuần bạn hay ghé góc nào trong thành phố để thư giãn thế?"
            )
        if ctx.get("candidate_bio") and len(icebreakers) < 3:
            snippet = ctx["candidate_bio"].strip().rstrip(".!")
            if len(snippet) > 55:
                snippet = snippet[:52].rsplit(" ", 1)[0] + "…"
            icebreakers.append(
                f"Chào {name}, mình ấn tượng với chia sẻ \"{snippet}\" trong hồ sơ của bạn. Kể thêm cho mình nghe với nhé!"
            )
        while len(icebreakers) < 3:
            defaults = [
                f"Chào {name}! Rất vui được kết nối với bạn trên Gần. Tuần này của bạn có điều gì vui không?",
                f"Xin chào {name}! AI gợi ý tụi mình có khá nhiều điểm chung thú vị, mình làm quen nhé!",
                f"Chào {name}, hôm nay của bạn thế nào? Nếu chọn một hoạt động yêu thích nhất vào cuối tuần thì bạn chọn gì?",
            ]
            for d in defaults:
                if d not in icebreakers and len(icebreakers) < 3:
                    icebreakers.append(d)

        return {
            "summary": summary,
            "highlights": highlights[:4],
            "icebreakers": icebreakers[:3],
            "generator": "graph_grounded_vi",
        }

    def generate_pair_insight(
        self,
        viewer_id: str,
        candidate_id: str,
        fallback_payload: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        ctx = self._merge_context(viewer_id, candidate_id, fallback_payload)
        scores = self.compute_hybrid_scores(ctx)
        local_gen = self._build_local_explanation_and_icebreakers(ctx, scores)

        # Thử làm giàu câu chữ qua Gemini nếu có GEMINI_API_KEY
        if self._gemini_key():
            sys_prompt = (
                "Bạn là trợ lý kết nối hẹn hò thông minh trên mạng xã hội Gần. "
                "Dựa ĐÚNG trên dữ liệu đồ thị Neo4j và điểm AI được cung cấp (không bịa thông tin), "
                "hãy trả về JSON hợp lệ gồm: "
                '{"summary": "1 câu giải thích lý do phù hợp bằng tiếng Việt ấm áp, tự nhiên (tối đa 38 từ)", '
                '"icebreakers": ["3 câu mở đầu trò chuyện tự nhiên, thân thiện bằng tiếng Việt"]}.'
            )
            user_prompt = json.dumps(
                {
                    "candidate_name": ctx["candidate_name"],
                    "candidate_bio": ctx["candidate_bio"],
                    "shared_interests": ctx["shared_interests"],
                    "candidate_interests": ctx["candidate_interests"],
                    "same_city": ctx["candidate_city"] if ctx["viewer_city"] == ctx["candidate_city"] else None,
                    "dating_goal": ctx["candidate_goal"],
                    "mutual_friends_count": len(ctx["mutual_friends"]),
                    "hybrid_score": scores["hybrid_score"],
                    "trust_score": scores["trust_score"],
                },
                ensure_ascii=False,
            )
            llm_out = self._call_gemini_json(sys_prompt, user_prompt)
            if isinstance(llm_out, dict):
                summary = str(llm_out.get("summary") or "").strip()
                ibs = [str(x).strip() for x in (llm_out.get("icebreakers") or []) if str(x).strip()]
                if summary and len(ibs) >= 2:
                    local_gen["summary"] = summary
                    local_gen["icebreakers"] = (ibs + local_gen["icebreakers"])[:3]
                    local_gen["generator"] = "gemini_graph_rag"

        return {
            "viewer_id": viewer_id,
            "candidate_id": candidate_id,
            "candidate_name": ctx["candidate_name"],
            "scores": scores,
            "graph_facts": {
                "shared_interests": ctx["shared_interests"],
                "mutual_friends": ctx["mutual_friends"],
                "mutual_friends_count": len(ctx["mutual_friends"]),
                "same_city": (
                    ctx["candidate_city"]
                    if ctx["viewer_city"] and ctx["viewer_city"] == ctx["candidate_city"]
                    else None
                ),
                "candidate_city": ctx["candidate_city"],
                "candidate_goal": ctx["candidate_goal"],
                "shared_hashtags": ctx["shared_hashtags"],
                "social_hops": ctx["social_hops"],
                "from_neo4j": ctx["from_neo4j"],
            },
            "summary": local_gen["summary"],
            "highlights": local_gen["highlights"],
            "icebreakers": local_gen["icebreakers"],
            "generator": local_gen["generator"],
        }

    def recommend_for_viewer(self, viewer_id: str, limit: int = 6) -> List[Dict[str, Any]]:
        rows = self.graph.get_top_candidates_for_viewer(viewer_id, limit=max(limit * 2, 10))
        results: List[Dict[str, Any]] = []
        for r in rows:
            cid = r.get("candidate_id")
            if not cid:
                continue
            insight = self.generate_pair_insight(viewer_id, cid, fallback_payload=r)
            results.append(insight)
        results.sort(key=lambda item: item["scores"]["hybrid_score"], reverse=True)
        return results[:limit]

    def status(self) -> dict:
        return {
            "neo4j_connected": self.graph.is_connected(),
            "gemini_configured": bool(self._gemini_key()),
            "gemini_model": self.gemini_model,
            "bio_embedding_mode": self.bio_engine.mode,
        }
