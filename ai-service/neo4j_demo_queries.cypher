// =============================================================================
// BỘ TRUY VẤN CYPHER CHUYÊN NGHIỆP CHO NEO4J BROWSER (LUÔN HIỂN THỊ ĐẦY ĐỦ DÂY NỐI)
// Lưu ý: Trong Neo4j Browser mới, BẮT BUỘC phải RETURN cả biến cạnh (r, p...)
// thì đồ thị mới vẽ đầy đủ các đường liên kết giữa các Node!
// =============================================================================

// 1. TOÀN CẢNH HỆ SINH THÁI ĐA TẦNG 6 MÀU (User, Interest, City, DatingGoal, Post, Hashtag)
// -> Dùng làm slide mở đầu cực kỳ ấn tượng, dày đặc và đầy đủ liên kết!
MATCH p1 = (u:User)-[r1:HAS_INTEREST|LIVES_IN|SEEKS|POSTED]->(target)
WITH p1, u LIMIT 180
OPTIONAL MATCH p2 = (u)-[r2:FRIEND_WITH|MATCHED_WITH|CHATTED_WITH]->(peer:User)
WITH p1, collect(p2)[0..2] AS social_paths
OPTIONAL MATCH p3 = (:Post)-[:TAGGED]->(:Hashtag)
WITH p1, social_paths, collect(p3)[0..25] AS tag_paths
RETURN p1, social_paths, tag_paths;

// 2. PHÂN TÍCH GRAPHRAG MULTI-HOP QUANH 1 NGƯỜI DÙNG (HIỂN THỊ RÕ DÂY NỐI SỞ THÍCH + BẠN CHUNG + THÀNH PHỐ)
MATCH (viewer:User {user_id: 'graph-member-001'})
MATCH p1 = (viewer)-[r1:HAS_INTEREST]->(i:Interest)<-[r2:HAS_INTEREST]-(candidate:User)
WHERE candidate.user_id <> viewer.user_id AND candidate.trust_score >= 82
WITH viewer, candidate, p1 LIMIT 35
OPTIONAL MATCH p2 = (viewer)-[:FRIEND_WITH]-(mutual:User)-[:FRIEND_WITH]-(candidate)
OPTIONAL MATCH p3 = (viewer)-[:LIVES_IN]->(city:City)<-[:LIVES_IN]-(candidate)
OPTIONAL MATCH p4 = (candidate)-[:SEEKS]->(goal:DatingGoal)
RETURN p1, p2, p3, p4;

// 3. MẠNG LƯỚI CỘNG ĐỒNG BẠN BÈ, GHÉP ĐÔI & TRÒ CHUYỆN (SOCIAL & DATING CLUSTERS)
MATCH p = (a:User)-[r:FRIEND_WITH|MATCHED_WITH|CHATTED_WITH|LIKED_PROFILE]->(b:User)
RETURN p
LIMIT 250;

// 4. MẠNG LƯỚI BÀI VIẾT, HASHTAG XU HƯỚNG & TƯƠNG TÁC CẢM XÚC (POST - HASHTAG - REACTION)
MATCH p1 = (author:User)-[:POSTED]->(post:Post)-[:TAGGED]->(tag:Hashtag)
WITH p1, post LIMIT 45
OPTIONAL MATCH p2 = (fan:User)-[:REACTED]->(post)
RETURN p1, p2
LIMIT 180;

// 5. ĐƯỜNG ĐI XÃ HỘI NGẮN NHẤT & CẦU NỐI GIỮA 2 CỤM CỘNG ĐỒNG KHÁC NHAU
MATCH (a:User {cluster_id: 'tech_cafe'}), (b:User {cluster_id: 'music_art'})
WHERE a.user_id <> b.user_id
WITH a, b LIMIT 8
MATCH p = shortestPath((a)-[:FRIEND_WITH|MATCHED_WITH|CHATTED_WITH*..4]-(b))
OPTIONAL MATCH p_int = (a)-[:HAS_INTEREST]->(:Interest)<-[:HAS_INTEREST]-(b)
RETURN p, p_int;

// 6. BẢNG XẾP HẠNG TOP NGƯỜI DÙNG UY TÍN AI (PHOBERT EMOTION TRUST + TOXICITY GUARDRAIL)
MATCH (u:User)
OPTIONAL MATCH (u)-[:HAS_INTEREST]->(i:Interest)
OPTIONAL MATCH (u)-[:LIVES_IN]->(c:City)
RETURN
  u.full_name AS HoTen,
  u.community AS CongDong,
  c.name AS ThanhPho,
  u.trust_score AS DiemTinCayAI,
  u.toxicity_count AS CanhBaoDocHai,
  collect(DISTINCT i.name)[0..4] AS SoThichNoiBat
ORDER BY DiemTinCayAI DESC, CanhBaoDocHai ASC
LIMIT 25;
