// =============================================================================
// BỘ TRUY VẤN CYPHER TRÌNH DIỄN BẢO VỆ ĐỒ ÁN TỐT NGHIỆP (NEO4J BROWSER)
// Mở qua SSH Tunnel:
// ssh -i "C:\Users\ADMIN\.ssh\id_ed25519_matching_vps" -L 7474:localhost:7474 -L 7687:localhost:7687 builder@160.191.50.25
// Sau đó truy cập: http://localhost:7474
// =============================================================================

// 1. TOÀN CẢNH ĐỒ THỊ ĐA TẦNG (6 LOẠI NODE & CÁC CỤM CỘNG ĐỒNG RỰC RỠ MÀU SẮC)
MATCH (u:User)-[r1:HAS_INTEREST|LIVES_IN|SEEKS]->(target)
OPTIONAL MATCH (u)-[r2:MATCHED_WITH|FRIEND_WITH|CHATTED_WITH]->(peer:User)
RETURN u, r1, target, r2, peer
LIMIT 220;

// 2. TRUY VẤN MULTI-HOP GRAPHRAG: TÌM ỨNG VIÊN PHÙ HỢP QUA SỞ THÍCH CHUNG + BẠN CHUNG + THÀNH PHỐ
MATCH (viewer:User)
WHERE viewer.is_real_account = true
WITH viewer LIMIT 1
MATCH (viewer)-[:HAS_INTEREST]->(i:Interest)<-[:HAS_INTEREST]-(candidate:User)
WHERE candidate.user_id <> viewer.user_id AND candidate.trust_score >= 80
OPTIONAL MATCH (viewer)-[:FRIEND_WITH]-(mutual:User)-[:FRIEND_WITH]-(candidate)
OPTIONAL MATCH (viewer)-[:LIVES_IN]->(city:City)<-[:LIVES_IN]-(candidate)
OPTIONAL MATCH (candidate)-[:SEEKS]->(goal:DatingGoal)
RETURN viewer, i, candidate, mutual, city, goal
LIMIT 120;

// 3. ĐƯỜNG ĐI XÃ HỘI NGẮN NHẤT (SHORTEST PATH - BẮC CẦU QUAN HỆ)
MATCH (a:User), (b:User)
WHERE a.user_id <> b.user_id AND a.cluster_id <> b.cluster_id
WITH a, b LIMIT 1
MATCH p = shortestPath((a)-[:FRIEND_WITH|MATCHED_WITH|CHATTED_WITH*..5]-(b))
RETURN p;

// 4. MẠNG LƯỚI BÀI VIẾT, HASHTAG XU HƯỚNG & CẢM XÚC TƯƠNG TÁC (EMOTION & TRUST)
MATCH (u:User)-[rp:POSTED]->(p:Post)-[rt:TAGGED]->(h:Hashtag)
OPTIONAL MATCH (fan:User)-[rr:REACTED]->(p)
RETURN u, rp, p, rt, h, fan, rr
LIMIT 160;

// 5. BẢNG XẾP HẠNG TOP NGƯỜI DÙNG UY TÍN AI (PHOBERT EMOTION TRUST + TOXICITY GUARDRAIL)
MATCH (u:User)
OPTIONAL MATCH (u)-[:HAS_INTEREST]->(i:Interest)
OPTIONAL MATCH (u)-[:LIVES_IN]->(c:City)
RETURN
  u.full_name AS HoTen,
  u.community AS CongDong,
  c.name AS ThanhPho,
  u.trust_score AS DiemTinCayAI,
  u.toxicity_count AS SoLanCanhBaoDocHai,
  collect(DISTINCT i.name)[0..4] AS SoThichNoiBat
ORDER BY DiemTinCayAI DESC, SoLanCanhBaoDocHai ASC
LIMIT 20;
