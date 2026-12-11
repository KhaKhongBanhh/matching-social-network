import math
import unittest

from emotion_trust_engine import EmotionTrustEngine
from bio_embedding_engine import BioEmbeddingEngine
from neo4j_graph import Neo4jGraphClient
from rag_engine import HybridGraphRagEngine, compute_graph_affinity


class UnifiedAiHubUnitTests(unittest.TestCase):
    def test_emotion_trust_engine_fallback_and_deltas(self):
        engine = EmotionTrustEngine()
        pos = engine.predict("Hôm nay mình rất vui và hạnh phúc khi gặp bạn, cảm ơn nhiều nhé!")
        self.assertEqual(pos["emotion"], "Enjoyment")
        self.assertEqual(pos["trust_delta"], 2)
        self.assertGreater(pos["confidence"], 0.3)

        neg = engine.predict("Thái độ quá tệ, tôi cực kỳ tức và bực mình!")
        self.assertEqual(neg["emotion"], "Anger")
        self.assertEqual(neg["trust_delta"], -10)

        sad = engine.predict("Hôm nay thấy buồn và cô đơn quá")
        self.assertEqual(sad["emotion"], "Sadness")
        self.assertEqual(sad["trust_delta"], -3)

        batch = engine.predict_batch(["Rất vui!", "Bình thường thôi"])
        self.assertEqual(len(batch), 2)

    def test_bio_embedding_engine_similarity_and_norm(self):
        bio = BioEmbeddingEngine()
        v1 = bio.embed_list("Kỹ sư phần mềm thích uống cà phê cuối tuần, chụp ảnh film và đọc sách")
        self.assertEqual(len(v1), 384)
        norm = math.sqrt(sum(x * x for x in v1))
        self.assertAlmostEqual(norm, 1.0, places=3)

        sim_close = bio.similarity(
            "Thích uống cà phê cuối tuần, chụp ảnh film và đọc sách",
            "Mê cà phê specialty, nhiếp ảnh chụp ảnh film và đọc sách mỗi tối",
        )
        sim_far = bio.similarity(
            "Thích uống cà phê cuối tuần, chụp ảnh film và đọc sách",
            "Đầu tư tài chính chứng khoán bất động sản kinh doanh xuất nhập khẩu",
        )
        self.assertGreater(sim_close, sim_far)

        scores = bio.score_candidates(
            "Mê du lịch bụi, cắm trại Đà Lạt và nhiếp ảnh",
            [
                "Thích cắm trại Đà Lạt, du lịch bụi và chụp ảnh",
                "Chỉ thích ngồi nhà chơi game bắn súng",
            ],
        )
        self.assertEqual(len(scores), 2)
        self.assertGreater(scores[0], scores[1])

    def test_hybrid_graph_rag_scoring_and_icebreakers(self):
        bio = BioEmbeddingEngine()
        # Dùng dummy graph client không kết nối mạng để test nhanh trên laptop
        graph = Neo4jGraphClient()
        graph.uri = "bolt://127.0.0.1:59999"
        rag = HybridGraphRagEngine(bio_engine=bio, graph_client=graph)

        aff_high = compute_graph_affinity({
            "shared_interests": ["Cà phê", "Nhiếp ảnh", "Du lịch"],
            "mutual_friends": ["Lê Hoàng Anh", "Phạm Thị Mai"],
            "viewer_city": "TP.HCM",
            "candidate_city": "TP.HCM",
            "viewer_goal": "Hẹn hò nghiêm túc",
            "candidate_goal": "Hẹn hò nghiêm túc",
            "shared_hashtags": ["#caphecuoituan"],
            "social_hops": 2,
        })
        aff_low = compute_graph_affinity({})
        self.assertGreater(aff_high, 0.75)
        self.assertGreater(aff_high, aff_low)

        insight = rag.generate_pair_insight(
            viewer_id="u-nam",
            candidate_id="u-hoa",
            fallback_payload={
                "viewer_name": "Nguyễn Văn Nam",
                "candidate_name": "Trần Thị Hoa",
                "viewer_bio": "Kỹ sư phần mềm thích cà phê, nhiếp ảnh và du lịch",
                "candidate_bio": "Food blogger yêu cà phê, nhiếp ảnh đường phố và du lịch",
                "viewer_interests": ["Cà phê", "Nhiếp ảnh", "Lập trình"],
                "candidate_interests": ["Cà phê", "Nhiếp ảnh", "Ẩm thực"],
                "viewer_city": "TP.HCM",
                "candidate_city": "TP.HCM",
                "viewer_goal": "Hẹn hò nghiêm túc",
                "candidate_goal": "Hẹn hò nghiêm túc",
                "trust_score": 94,
                "toxicity_count": 0,
            },
        )
        self.assertGreaterEqual(insight["scores"]["hybrid_score"], 75)
        self.assertEqual(insight["scores"]["trust_score"], 94)
        self.assertTrue(insight["scores"]["safety_verified"])
        self.assertIn("Cà phê", insight["graph_facts"]["shared_interests"])
        self.assertEqual(len(insight["icebreakers"]), 3)
        self.assertTrue(len(insight["summary"]) > 20)


if __name__ == "__main__":
    unittest.main()
