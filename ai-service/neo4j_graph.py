import os
import logging
from typing import Any, Dict, List, Optional

logger = logging.getLogger("ai-service.neo4j")


class Neo4jGraphClient:
    """
    Quản lý kết nối Neo4j 5, truy vấn ngữ cảnh đồ thị đa bước (Multi-hop Graph Traversal)
    cho Hybrid GraphRAG và cập nhật thời gian thực Trust Score / Toxicity / Chat Interaction.
    """

    def __init__(self) -> None:
        self.uri = os.getenv("NEO4J_URI", "bolt://neo4j:7687")
        self.user = os.getenv("NEO4J_USER", "neo4j")
        self.password = os.getenv("NEO4J_PASSWORD", "neo4j_msn_2026")
        self.driver = None

    def connect(self) -> bool:
        if self.driver is not None:
            return True
        try:
            from neo4j import GraphDatabase

            self.driver = GraphDatabase.driver(
                self.uri,
                auth=(self.user, self.password),
                connection_timeout=3.0,
                max_connection_lifetime=1800,
            )
            self.driver.verify_connectivity()
            logger.info(f">>> Kết nối Neo4j thành công tại {self.uri}! <<<")
            self.ensure_schema()
            return True
        except Exception as exc:
            logger.warning(f"Neo4j chưa sẵn sàng tại {self.uri}: {exc}")
            self.driver = None
            return False

    def close(self) -> None:
        if self.driver is not None:
            try:
                self.driver.close()
            except Exception:
                pass
            self.driver = None

    def is_connected(self) -> bool:
        if self.driver is None:
            return self.connect()
        try:
            self.driver.verify_connectivity()
            return True
        except Exception:
            self.close()
            return False

    def ensure_schema(self) -> None:
        if self.driver is None:
            return
        queries = [
            "CREATE CONSTRAINT user_id_unique IF NOT EXISTS FOR (u:User) REQUIRE u.user_id IS UNIQUE",
            "CREATE CONSTRAINT interest_name_unique IF NOT EXISTS FOR (i:Interest) REQUIRE i.name IS UNIQUE",
            "CREATE CONSTRAINT city_name_unique IF NOT EXISTS FOR (c:City) REQUIRE c.name IS UNIQUE",
            "CREATE CONSTRAINT goal_name_unique IF NOT EXISTS FOR (g:DatingGoal) REQUIRE g.name IS UNIQUE",
            "CREATE CONSTRAINT post_id_unique IF NOT EXISTS FOR (p:Post) REQUIRE p.post_id IS UNIQUE",
            "CREATE CONSTRAINT hashtag_tag_unique IF NOT EXISTS FOR (h:Hashtag) REQUIRE h.tag IS UNIQUE",
            "CREATE INDEX user_trust_idx IF NOT EXISTS FOR (u:User) ON (u.trust_score)",
        ]
        try:
            with self.driver.session() as session:
                for q in queries:
                    session.run(q)
        except Exception as exc:
            logger.warning(f"Không thể khởi tạo constraint Neo4j: {exc}")

    def record_chat_interaction(
        self,
        sender_id: str,
        recipient_id: Optional[str],
        emotion: str,
        trust_delta: int,
        is_flagged: bool = False,
        moderation_category: str = "CLEAN",
        sender_name: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        if not sender_id or not self.is_connected():
            return None

        cypher = """
        MERGE (s:User {user_id: $sender_id})
        ON CREATE SET
            s.full_name = COALESCE($sender_name, $sender_id),
            s.trust_score = 82,
            s.toxicity_count = 0,
            s.positive_msg_count = 0,
            s.total_msg_count = 0
        SET
            s.full_name = COALESCE($sender_name, s.full_name),
            s.total_msg_count = COALESCE(s.total_msg_count, 0) + 1,
            s.positive_msg_count = COALESCE(s.positive_msg_count, 0) + CASE WHEN $trust_delta > 0 THEN 1 ELSE 0 END,
            s.toxicity_count = COALESCE(s.toxicity_count, 0) + CASE WHEN $is_flagged THEN 1 ELSE 0 END,
            s.last_emotion = $emotion,
            s.trust_score = CASE
                WHEN COALESCE(s.trust_score, 82) + $effective_delta > 100 THEN 100
                WHEN COALESCE(s.trust_score, 82) + $effective_delta < 10 THEN 10
                ELSE COALESCE(s.trust_score, 82) + $effective_delta
            END,
            s.updated_at = datetime()
        WITH s
        CALL {
            WITH s
            WITH s WHERE $recipient_id IS NOT NULL AND $recipient_id <> '' AND $recipient_id <> $sender_id
            MERGE (r:User {user_id: $recipient_id})
            ON CREATE SET r.full_name = $recipient_id, r.trust_score = 82, r.toxicity_count = 0
            MERGE (s)-[rel:CHATTED_WITH]->(r)
            ON CREATE SET rel.msg_count = 0, rel.trust_delta_total = 0
            SET
                rel.msg_count = COALESCE(rel.msg_count, 0) + 1,
                rel.dominant_emotion = $emotion,
                rel.last_moderation = $moderation_category,
                rel.trust_delta_total = COALESCE(rel.trust_delta_total, 0) + $effective_delta,
                rel.updated_at = datetime()
            RETURN count(rel) AS linked
        }
        RETURN s.user_id AS user_id, s.trust_score AS trust_score, s.toxicity_count AS toxicity_count
        """
        penalty = -12 if moderation_category == "HATE" else (-5 if is_flagged else 0)
        effective_delta = int(trust_delta) + penalty
        # Giới hạn biên độ mỗi tin nhắn để điểm tin cậy mượt và thực tế
        effective_delta = max(-15, min(3, effective_delta))

        try:
            with self.driver.session() as session:
                rec = session.run(
                    cypher,
                    sender_id=sender_id,
                    recipient_id=recipient_id,
                    sender_name=sender_name,
                    emotion=emotion,
                    trust_delta=int(trust_delta),
                    effective_delta=effective_delta,
                    is_flagged=bool(is_flagged),
                    moderation_category=moderation_category,
                ).single()
                return dict(rec) if rec else None
        except Exception as exc:
            logger.warning(f"Lỗi cập nhật tương tác chat lên Neo4j: {exc}")
            return None

    def get_pair_context(self, viewer_id: str, candidate_id: str) -> Optional[Dict[str, Any]]:
        if not viewer_id or not candidate_id or not self.is_connected():
            return None

        cypher = """
        OPTIONAL MATCH (v:User {user_id: $viewer_id})
        OPTIONAL MATCH (c:User {user_id: $candidate_id})
        WITH v, c
        WHERE c IS NOT NULL
        OPTIONAL MATCH (v)-[:HAS_INTEREST]->(si:Interest)<-[:HAS_INTEREST]-(c)
        WITH v, c, collect(DISTINCT si.name) AS shared_interests
        OPTIONAL MATCH (c)-[:HAS_INTEREST]->(ci:Interest)
        WITH v, c, shared_interests, collect(DISTINCT ci.name) AS candidate_interests
        OPTIONAL MATCH (v)-[:HAS_INTEREST]->(vi:Interest)
        WITH v, c, shared_interests, candidate_interests, collect(DISTINCT vi.name) AS viewer_interests
        OPTIONAL MATCH (v)-[:FRIEND_WITH]-(mf:User)-[:FRIEND_WITH]-(c)
        WHERE mf.user_id <> v.user_id AND mf.user_id <> c.user_id
        WITH v, c, shared_interests, candidate_interests, viewer_interests, collect(DISTINCT mf.full_name) AS mutual_friends
        OPTIONAL MATCH (v)-[:LIVES_IN]->(vc:City)
        OPTIONAL MATCH (c)-[:LIVES_IN]->(cc:City)
        OPTIONAL MATCH (v)-[:SEEKS]->(vg:DatingGoal)
        OPTIONAL MATCH (c)-[:SEEKS]->(cg:DatingGoal)
        OPTIONAL MATCH (v)-[:REACTED|POSTED]->(:Post)-[:TAGGED]->(sh:Hashtag)<-[:TAGGED]-(:Post)<-[:REACTED|POSTED]-(c)
        WITH v, c, shared_interests, candidate_interests, viewer_interests, mutual_friends,
             vc.name AS viewer_city, cc.name AS candidate_city,
             vg.name AS viewer_goal, cg.name AS candidate_goal,
             collect(DISTINCT sh.tag) AS shared_hashtags
        OPTIONAL MATCH p = shortestPath((v)-[:FRIEND_WITH|MATCHED_WITH|CHATTED_WITH*..4]-(c))
        RETURN
            c.user_id AS candidate_id,
            c.full_name AS candidate_name,
            c.bio AS candidate_bio,
            c.age AS candidate_age,
            c.gender AS candidate_gender,
            COALESCE(c.trust_score, 85) AS trust_score,
            COALESCE(c.toxicity_count, 0) AS toxicity_count,
            COALESCE(c.community, '') AS candidate_community,
            v.full_name AS viewer_name,
            v.bio AS viewer_bio,
            shared_interests,
            candidate_interests,
            viewer_interests,
            mutual_friends,
            viewer_city,
            candidate_city,
            viewer_goal,
            candidate_goal,
            shared_hashtags,
            CASE WHEN p IS NULL THEN null ELSE length(p) END AS social_hops
        """
        try:
            with self.driver.session() as session:
                rec = session.run(cypher, viewer_id=viewer_id, candidate_id=candidate_id).single()
                return dict(rec) if rec else None
        except Exception as exc:
            logger.warning(f"Lỗi truy vấn get_pair_context Neo4j: {exc}")
            return None

    def get_top_candidates_for_viewer(self, viewer_id: str, limit: int = 12) -> List[Dict[str, Any]]:
        if not viewer_id or not self.is_connected():
            return []

        cypher = """
        MATCH (c:User)
        WHERE c.user_id <> $viewer_id AND COALESCE(c.toxicity_count, 0) < 5
        OPTIONAL MATCH (v:User {user_id: $viewer_id})
        OPTIONAL MATCH (v)-[:HAS_INTEREST]->(si:Interest)<-[:HAS_INTEREST]-(c)
        WITH v, c, collect(DISTINCT si.name) AS shared_interests
        OPTIONAL MATCH (c)-[:HAS_INTEREST]->(ci:Interest)
        WITH v, c, shared_interests, collect(DISTINCT ci.name) AS candidate_interests
        OPTIONAL MATCH (v)-[:FRIEND_WITH]-(mf:User)-[:FRIEND_WITH]-(c)
        WHERE mf.user_id <> v.user_id AND mf.user_id <> c.user_id
        WITH v, c, shared_interests, candidate_interests, collect(DISTINCT mf.full_name) AS mutual_friends
        OPTIONAL MATCH (v)-[:LIVES_IN]->(vc:City)
        OPTIONAL MATCH (c)-[:LIVES_IN]->(cc:City)
        OPTIONAL MATCH (v)-[:SEEKS]->(vg:DatingGoal)
        OPTIONAL MATCH (c)-[:SEEKS]->(cg:DatingGoal)
        OPTIONAL MATCH (v)-[:REACTED|POSTED]->(:Post)-[:TAGGED]->(sh:Hashtag)<-[:TAGGED]-(:Post)<-[:REACTED|POSTED]-(c)
        WITH v, c, shared_interests, candidate_interests, mutual_friends,
             vc.name AS viewer_city, cc.name AS candidate_city,
             vg.name AS viewer_goal, cg.name AS candidate_goal,
             collect(DISTINCT sh.tag) AS shared_hashtags
        WITH v, c, shared_interests, candidate_interests, mutual_friends,
             viewer_city, candidate_city, viewer_goal, candidate_goal, shared_hashtags,
             (size(shared_interests) * 18
              + size(mutual_friends) * 15
              + CASE WHEN viewer_city IS NOT NULL AND viewer_city = candidate_city THEN 16 ELSE 0 END
              + CASE WHEN viewer_goal IS NOT NULL AND viewer_goal = candidate_goal THEN 18 ELSE 0 END
              + size(shared_hashtags) * 8
              + COALESCE(c.trust_score, 85) * 0.25
              - COALESCE(c.toxicity_count, 0) * 15) AS raw_graph_rank
        ORDER BY raw_graph_rank DESC
        LIMIT $limit
        RETURN
            c.user_id AS candidate_id,
            c.full_name AS candidate_name,
            c.bio AS candidate_bio,
            c.age AS candidate_age,
            c.gender AS candidate_gender,
            COALESCE(c.trust_score, 85) AS trust_score,
            COALESCE(c.toxicity_count, 0) AS toxicity_count,
            COALESCE(c.community, '') AS candidate_community,
            v.full_name AS viewer_name,
            v.bio AS viewer_bio,
            shared_interests,
            candidate_interests,
            mutual_friends,
            viewer_city,
            candidate_city,
            viewer_goal,
            candidate_goal,
            shared_hashtags
        """
        try:
            with self.driver.session() as session:
                rows = session.run(cypher, viewer_id=viewer_id, limit=int(limit))
                return [dict(r) for r in rows]
        except Exception as exc:
            logger.warning(f"Lỗi get_top_candidates_for_viewer Neo4j: {exc}")
            return []

    def get_summary(self) -> Dict[str, Any]:
        if not self.is_connected():
            return {"connected": False, "uri": self.uri, "nodes": {}, "relationships": {}}

        try:
            with self.driver.session() as session:
                node_rows = session.run(
                    "MATCH (n) UNWIND labels(n) AS lbl RETURN lbl, count(n) AS cnt ORDER BY cnt DESC"
                )
                nodes = {r["lbl"]: r["cnt"] for r in node_rows}

                rel_rows = session.run(
                    "MATCH ()-[r]->() RETURN type(r) AS rel_type, count(r) AS cnt ORDER BY cnt DESC"
                )
                rels = {r["rel_type"]: r["cnt"] for r in rel_rows}

                trust_rec = session.run(
                    "MATCH (u:User) RETURN round(avg(COALESCE(u.trust_score, 85)), 1) AS avg_trust, count(u) AS users"
                ).single()

                return {
                    "connected": True,
                    "uri": self.uri,
                    "total_nodes": sum(nodes.values()),
                    "total_relationships": sum(rels.values()),
                    "avg_trust_score": float(trust_rec["avg_trust"] or 85.0) if trust_rec else 85.0,
                    "nodes": nodes,
                    "relationships": rels,
                }
        except Exception as exc:
            logger.warning(f"Lỗi get_summary Neo4j: {exc}")
            return {"connected": False, "uri": self.uri, "error": str(exc)}
