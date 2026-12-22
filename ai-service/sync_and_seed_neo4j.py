"""
Đồng bộ dữ liệu thật từ PostgreSQL sang Neo4j VÀ làm giàu đồ thị mạng xã hội - hẹn hò
(6 loại Node, 9+ loại Cạnh, ~60+ Users phân thành 5 cụm cộng đồng tự nhiên, 400+ cạnh tương tác)
phục vụ Hybrid GraphRAG và trình diễn trực quan trên Neo4j Browser.

Chạy hoàn toàn idempotent (dùng MERGE, chạy nhiều lần không bị trùng dữ liệu).
"""

import os
import random
import logging
from typing import Any, Dict, List, Optional

from neo4j_graph import Neo4jGraphClient
from bio_embedding_engine import BioEmbeddingEngine

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("neo4j-sync-seed")

REGION_TO_CITY: Dict[str, str] = {
    "79": "TP.HCM",
    "01": "Hà Nội",
    "48": "Đà Nẵng",
    "92": "Cần Thơ",
    "31": "Hải Phòng",
    "68": "Đà Lạt",
}

GOAL_NORMALIZE: Dict[str, str] = {
    "SERIOUS": "Hẹn hò nghiêm túc",
    "LONG_TERM": "Hẹn hò nghiêm túc",
    "LONG_TERM_PARTNER": "Hẹn hò nghiêm túc",
    "COMPANION": "Tìm bạn đồng hành",
    "TRAVEL_BUDDY": "Tìm bạn đồng hành",
    "FRIENDS": "Kết bạn cùng sở thích",
    "NEW_FRIENDS": "Kết bạn cùng sở thích",
    "CASUAL": "Mở rộng mối quan hệ",
    "OPEN": "Mở rộng mối quan hệ",
}

TAG_ID_TO_VI: Dict[str, str] = {
    "coffee": "Cà phê",
    "cafe": "Cà phê",
    "travel": "Du lịch",
    "coding": "Lập trình",
    "tech": "Lập trình",
    "technology": "Lập trình",
    "photography": "Nhiếp ảnh",
    "photo": "Nhiếp ảnh",
    "sports": "Thể thao",
    "fitness": "Thể thao",
    "music": "Âm nhạc",
    "food": "Ẩm thực",
    "cooking": "Nấu ăn",
    "reading": "Đọc sách",
    "books": "Đọc sách",
    "movies": "Phim ảnh",
    "cinema": "Phim ảnh",
    "running": "Chạy bộ",
    "pets": "Thú cưng",
    "design": "Thiết kế",
    "hiking": "Leo núi",
    "boardgames": "Boardgame",
    "yoga": "Yoga",
    "guitar": "Guitar",
    "camping": "Cắm trại",
    "startup": "Khởi nghiệp",
    "volunteer": "Tình nguyện",
}

CITIES = [
    {"name": "TP.HCM", "region": "Miền Nam"},
    {"name": "Hà Nội", "region": "Miền Bắc"},
    {"name": "Đà Nẵng", "region": "Miền Trung"},
    {"name": "Đà Lạt", "region": "Tây Nguyên"},
    {"name": "Cần Thơ", "region": "Miền Tây"},
    {"name": "Hải Phòng", "region": "Miền Bắc"},
]

DATING_GOALS = [
    {"name": "Hẹn hò nghiêm túc", "tier": "long_term"},
    {"name": "Tìm bạn đồng hành", "tier": "companion"},
    {"name": "Kết bạn cùng sở thích", "tier": "interest"},
    {"name": "Mở rộng mối quan hệ", "tier": "social"},
]

INTEREST_CATALOG = [
    {"name": "Cà phê", "category": "Lifestyle"},
    {"name": "Du lịch", "category": "Explore"},
    {"name": "Lập trình", "category": "Tech"},
    {"name": "Nhiếp ảnh", "category": "Creative"},
    {"name": "Thể thao", "category": "Wellness"},
    {"name": "Âm nhạc", "category": "Creative"},
    {"name": "Ẩm thực", "category": "Lifestyle"},
    {"name": "Đọc sách", "category": "Knowledge"},
    {"name": "Phim ảnh", "category": "Entertainment"},
    {"name": "Chạy bộ", "category": "Wellness"},
    {"name": "Nấu ăn", "category": "Lifestyle"},
    {"name": "Thú cưng", "category": "Lifestyle"},
    {"name": "Thiết kế", "category": "Creative"},
    {"name": "Leo núi", "category": "Explore"},
    {"name": "Boardgame", "category": "Entertainment"},
    {"name": "Yoga", "category": "Wellness"},
    {"name": "Guitar", "category": "Creative"},
    {"name": "Cắm trại", "category": "Explore"},
    {"name": "Khởi nghiệp", "category": "Tech"},
    {"name": "Tình nguyện", "category": "Community"},
]

CLUSTERS = [
    {
        "id": "tech_cafe",
        "label": "Cộng đồng Công nghệ & Cà phê",
        "core_interests": ["Lập trình", "Cà phê", "Thiết kế", "Khởi nghiệp", "Boardgame", "Đọc sách"],
        "hashtags": ["#techlife", "#caphecuoituan", "#docsach"],
        "bios": [
            "Kỹ sư phần mềm thích ngồi quán cà phê yên tĩnh cuối tuần, mê sản phẩm tinh tế và những cuộc trò chuyện sâu sắc.",
            "Làm thiết kế sản phẩm số, thích la cà quán cà phê specialty và chơi boardgame cùng nhóm bạn thân.",
            "Đam mê công nghệ, AI và khởi nghiệp. Cuối tuần thường đọc sách hoặc dạo phố tìm góc cà phê mới.",
        ],
    },
    {
        "id": "travel_photo",
        "label": "Cộng đồng Du lịch & Nhiếp ảnh",
        "core_interests": ["Du lịch", "Nhiếp ảnh", "Cắm trại", "Leo núi", "Cà phê", "Âm nhạc"],
        "hashtags": ["#dulichbui", "#streetphotography", "#camping", "#saigonvibes"],
        "bios": [
            "Mê xê dịch và săn bình minh bằng máy ảnh film. Luôn sẵn sàng cho những chuyến cắm trại cuối tuần.",
            "Thích khám phá những cung đường đèo mới, chụp ảnh đời thường và nghe nhạc acoustic lúc chiều tà.",
            "Yêu thiên nhiên, leo núi và những chuyến đi ngẫu hứng. Tìm người bạn đồng hành cùng tần số.",
        ],
    },
    {
        "id": "music_art",
        "label": "Cộng đồng Âm nhạc & Nghệ thuật",
        "core_interests": ["Âm nhạc", "Guitar", "Phim ảnh", "Nhiếp ảnh", "Thiết kế", "Thú cưng"],
        "hashtags": ["#indieviet", "#hanoimua", "#streetphotography"],
        "bios": [
            "Thích đệm guitar hát nhạc indie, mê phim điện ảnh châu Á và nuôi một bé mèo mướp siêu quấn người.",
            "Yêu không gian nghệ thuật, triển lãm cuối tuần, nhạc jazz và những buổi tối xem phim cùng nhau.",
            "Sống giàu cảm xúc, thích viết lách, nghe podcast và dạo quanh hồ Tây những chiều thu mát mẻ.",
        ],
    },
    {
        "id": "sport_wellness",
        "label": "Cộng đồng Thể thao & Sống khỏe",
        "core_interests": ["Thể thao", "Chạy bộ", "Yoga", "Leo núi", "Nấu ăn", "Tình nguyện"],
        "hashtags": ["#chaybo", "#healthyfood", "#camping"],
        "bios": [
            "Dậy sớm chạy bộ 5km mỗi sáng, thích tự nấu bữa ăn healthy và lan tỏa năng lượng tích cực mỗi ngày.",
            "Yêu lối sống lành mạnh, tập Yoga, chạy half-marathon và tham gia các hoạt động thiện nguyện cuối tuần.",
            "Năng động, kỷ luật nhưng rất vui tính. Tìm người cùng chạy bộ buổi sáng rồi đi ăn sáng uống cà phê.",
        ],
    },
    {
        "id": "food_book",
        "label": "Cộng đồng Ẩm thực & Đọc sách",
        "core_interests": ["Ẩm thực", "Nấu ăn", "Đọc sách", "Cà phê", "Phim ảnh", "Thú cưng"],
        "hashtags": ["#healthyfood", "#docsach", "#caphecuoituan", "#henhonghiemtuc"],
        "bios": [
            "Thích tự tay nấu bữa tối ấm cúng, đọc tiểu thuyết trinh thám và khám phá các quán ăn nhỏ chuẩn vị.",
            "Food lover chính hiệu, thích chia sẻ công thức nấu ăn ngon và trò chuyện chân thành sau giờ làm.",
            "Trân trọng những điều giản dị: một cuốn sách hay, một tách trà ấm và một người lắng nghe.",
        ],
    },
]

SYNTHETIC_FIRST_NAMES = [
    "Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Võ", "Đặng",
    "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý", "Trương", "Đinh", "Mai", "Tạ",
]
SYNTHETIC_MALE_GIVEN = [
    "Minh Quân", "Quốc Bảo", "Tuấn Kiệt", "Gia Huy", "Đức Anh", "Hải Đăng",
    "Quang Minh", "Nhật Nam", "Trọng Nghĩa", "Khôi Nguyên", "Thế Vinh", "Hoàng Long",
    "Anh Tuấn", "Minh Khang", "Gia Bảo", "Minh Triết", "Thành Đạt", "Quốc Khánh",
    "Tuấn Dũng", "Minh Đức", "Đăng Khoa", "Quang Huy", "Minh Nhật", "Quốc Việt",
    "Trung Kiên", "Hữu Phước", "Bảo Lâm", "Xuân Trường", "Việt Hoàng", "Thanh Tùng",
]
SYNTHETIC_FEMALE_GIVEN = [
    "Thảo Vy", "Ngọc Ánh", "Minh Châu", "Khánh Linh", "Phương Thảo", "Thanh Trúc",
    "Bảo Ngọc", "Hà My", "Lan Anh", "Diệu Linh", "Minh Thư", "Quỳnh Hương",
    "Khánh Vân", "Thu Hà", "Ngọc Hân", "Phương Nhi", "Minh Ánh", "Bảo Trân",
    "Thanh Hà", "Tuyết Nhi", "Ngọc Bích", "Thanh Tâm", "Thảo Nguyên", "Minh Ngọc",
    "Yến Nhi", "Tú Anh", "Gia Hân", "Kim Ngân", "Thùy Dương", "Nhã Phương",
]
SYNTHETIC_NAMES = []
for _idx in range(60):
    _ln_m = SYNTHETIC_FIRST_NAMES[(_idx * 3) % len(SYNTHETIC_FIRST_NAMES)]
    _ln_f = SYNTHETIC_FIRST_NAMES[(_idx * 3 + 1) % len(SYNTHETIC_FIRST_NAMES)]
    SYNTHETIC_NAMES.append((f"{_ln_m} {SYNTHETIC_MALE_GIVEN[_idx % len(SYNTHETIC_MALE_GIVEN)]}", "MALE"))
    SYNTHETIC_NAMES.append((f"{_ln_f} {SYNTHETIC_FEMALE_GIVEN[_idx % len(SYNTHETIC_FEMALE_GIVEN)]}", "FEMALE"))

SAMPLE_POST_TEMPLATES = [
    ("Sáng chủ nhật tìm được quán cà phê rang xay thơm nức trong con hẻm nhỏ, ngồi code mà thấy bình yên lạ!", "Enjoyment", 2, ["#caphecuoituan", "#techlife"]),
    ("Chuyến cắm trại săn mây Đà Lạt cuối tuần vừa rồi thật sự nạp lại 200% năng lượng cho cả tháng!", "Enjoyment", 2, ["#camping", "#dulichbui"]),
    ("Hoàn thành cự ly 10km sáng nay dưới tiết trời mát rượi, cảm giác vượt qua chính mình tuyệt vời!", "Enjoyment", 2, ["#chaybo", "#healthyfood"]),
    ("Tối mưa mở đĩa nhạc indie Việt quen thuộc và đọc nốt cuốn sách còn dang dở, ai cùng gu điểm danh nhé!", "Enjoyment", 2, ["#indieviet", "#docsach"]),
    ("Lần đầu thử tự làm mì Ý sốt kem nấm tại nhà mà thành công ngoài mong đợi luôn!", "Surprise", 0, ["#healthyfood", "#henhonghiemtuc"]),
    ("Chiều lang thang chụp ảnh phố cổ bắt được khoảnh khắc nắng xuyên qua tán cây đẹp mê hồn.", "Enjoyment", 2, ["#streetphotography", "#hanoimua"]),
    ("Góc tìm bạn đồng hành leo núi cuối tháng này, nhóm mình đang có 4 người siêu vui và hòa đồng!", "Enjoyment", 2, ["#dulichbui", "#camping"]),
    ("Một mối quan hệ bền vững luôn bắt đầu từ sự chân thành, tôn trọng và biết lắng nghe nhau mỗi ngày.", "Enjoyment", 2, ["#henhonghiemtuc", "#saigonvibes"]),
]


def fetch_postgres_snapshot() -> Dict[str, List[Dict[str, Any]]]:
    """Đọc dữ liệu thực tế từ PostgreSQL (nếu kết nối được) để đồng bộ 100% tài khoản thật lên Neo4j."""
    db_host = os.getenv("DB_HOST", "postgres")
    db_port = int(os.getenv("DB_PORT", "5432"))
    db_name = os.getenv("DB_NAME", "matching_social_network")
    db_user = os.getenv("ACCOUNT_DB_USER", os.getenv("POSTGRES_USER", "postgres"))
    db_pass = os.getenv("ACCOUNT_DB_PASS", os.getenv("POSTGRES_PASSWORD", "postgres123"))

    snapshot: Dict[str, List[Dict[str, Any]]] = {
        "users": [],
        "friendships": [],
        "matches": [],
        "swipes": [],
    }
    try:
        import psycopg2
        import psycopg2.extras

        conn = psycopg2.connect(
            host=db_host,
            port=db_port,
            dbname=db_name,
            user=db_user,
            password=db_pass,
            connect_timeout=4,
        )
        with conn:
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                cur.execute(
                    """
                    SELECT
                        u.user_id,
                        u.full_name,
                        u.gender::text AS gender,
                        EXTRACT(YEAR FROM AGE(COALESCE(u.date_of_birth, DATE '2001-01-01')))::int AS age,
                        COALESCE(dp.bio, u.bio, '') AS bio,
                        dp.region_code,
                        dp.dating_goal::text AS dating_goal,
                        dp.interest_tags
                    FROM account.users u
                    LEFT JOIN dating.dating_profiles dp ON dp.user_id = u.user_id
                    LIMIT 100
                    """
                )
                snapshot["users"] = [dict(r) for r in cur.fetchall()]

                cur.execute(
                    """
                    SELECT requester_id AS u1, addressee_id AS u2
                    FROM friend.friendships
                    WHERE status = 'ACCEPTED'
                    LIMIT 300
                    """
                )
                snapshot["friendships"] = [dict(r) for r in cur.fetchall()]

                cur.execute(
                    """
                    SELECT user_id_1 AS u1, user_id_2 AS u2
                    FROM dating.dating_matches
                    LIMIT 200
                    """
                )
                snapshot["matches"] = [dict(r) for r in cur.fetchall()]

                cur.execute(
                    """
                    SELECT swiper_id AS u1, target_user_id AS u2, direction::text AS direction
                    FROM dating.dating_swipes
                    WHERE direction IN ('RIGHT', 'SUPER')
                    LIMIT 300
                    """
                )
                snapshot["swipes"] = [dict(r) for r in cur.fetchall()]
        conn.close()
        logger.info(
            f"Đã đọc PostgreSQL ({db_name}): {len(snapshot['users'])} users, "
            f"{len(snapshot['friendships'])} friendships, {len(snapshot['matches'])} matches."
        )
    except Exception as exc:
        logger.warning(f"Bỏ qua đồng bộ trực tiếp PostgreSQL (sẽ seed bộ đồ thị chuẩn): {exc}")

    return snapshot


def run_sync_and_seed(target_total_users: int = 60) -> Dict[str, Any]:
    rng = random.Random(20261211)
    graph = Neo4jGraphClient()
    if not graph.connect():
        raise RuntimeError(f"Không thể kết nối tới Neo4j tại {graph.uri}")

    bio_engine = BioEmbeddingEngine()
    bio_engine.load()

    pg_data = fetch_postgres_snapshot()

    with graph.driver.session() as session:
        # 1. Tạo Danh mục Cities, DatingGoals, Interests, Hashtags
        for city in CITIES:
            session.run(
                "MERGE (c:City {name: $name}) SET c.region = $region",
                name=city["name"],
                region=city["region"],
            )
        for goal in DATING_GOALS:
            session.run(
                "MERGE (g:DatingGoal {name: $name}) SET g.tier = $tier",
                name=goal["name"],
                tier=goal["tier"],
            )
        for interest in INTEREST_CATALOG:
            session.run(
                "MERGE (i:Interest {name: $name}) SET i.category = $category",
                name=interest["name"],
                category=interest["category"],
            )

        all_users: List[Dict[str, Any]] = []

        # 2. Đồng bộ toàn bộ User thực tế từ PostgreSQL vào các Cluster phù hợp
        for idx, u in enumerate(pg_data["users"]):
            cluster = CLUSTERS[idx % len(CLUSTERS)]
            raw_tags = u.get("interest_tags") or []
            if isinstance(raw_tags, str):
                raw_tags = [t.strip() for t in raw_tags.strip("{}").split(",") if t.strip()]
            mapped_interests = []
            for t in raw_tags:
                key = str(t).lower().strip()
                mapped_interests.append(TAG_ID_TO_VI.get(key, cluster["core_interests"][len(mapped_interests) % len(cluster["core_interests"])]))
            if len(mapped_interests) < 3:
                for ci in cluster["core_interests"]:
                    if ci not in mapped_interests:
                        mapped_interests.append(ci)
                    if len(mapped_interests) >= 4:
                        break

            city_name = REGION_TO_CITY.get(str(u.get("region_code") or ""), CITIES[idx % len(CITIES)]["name"])
            raw_goal = str(u.get("dating_goal") or "").upper()
            goal_name = GOAL_NORMALIZE.get(raw_goal, DATING_GOALS[idx % len(DATING_GOALS)]["name"])
            bio_text = (u.get("bio") or "").strip() or cluster["bios"][idx % len(cluster["bios"])]
            trust_score = rng.randint(84, 97)

            user_record = {
                "user_id": u["user_id"],
                "full_name": u["full_name"] or f"Thành viên {idx + 1}",
                "gender": u.get("gender") or ("MALE" if idx % 2 == 0 else "FEMALE"),
                "age": int(u.get("age") or rng.randint(21, 30)),
                "bio": bio_text,
                "city": city_name,
                "goal": goal_name,
                "interests": mapped_interests[:5],
                "cluster_id": cluster["id"],
                "community": cluster["label"],
                "trust_score": trust_score,
                "is_real": True,
            }
            all_users.append(user_record)

        # 3. Mở rộng thêm người dùng mô phỏng thực tế để đủ ~60 User đa cụm chuyên nghiệp
        existing_ids = {u["user_id"] for u in all_users}
        needed = max(0, target_total_users - len(all_users))
        for i in range(needed):
            syn_id = f"graph-member-{i + 1:03d}"
            if syn_id in existing_ids:
                continue
            name, gender = SYNTHETIC_NAMES[i % len(SYNTHETIC_NAMES)]
            cluster = CLUSTERS[i % len(CLUSTERS)]
            chosen_interests = rng.sample(cluster["core_interests"], k=min(4, len(cluster["core_interests"])))
            # Thêm 1 sở thích giao thoa từ cụm khác để tạo cầu nối tự nhiên giữa các cụm
            other_cluster = CLUSTERS[(i + 2) % len(CLUSTERS)]
            bridge_interest = rng.choice(other_cluster["core_interests"])
            if bridge_interest not in chosen_interests:
                chosen_interests.append(bridge_interest)

            city_name = CITIES[(i // 2) % len(CITIES)]["name"]
            goal_name = DATING_GOALS[i % len(DATING_GOALS)]["name"]
            bio_text = cluster["bios"][i % len(cluster["bios"])]
            # Một vài tài khoản có điểm tin cậy thấp hơn để đồ thị phân hóa chân thực
            trust_score = rng.randint(58, 72) if i % 17 == 16 else rng.randint(80, 98)
            tox_count = 2 if i % 17 == 16 else 0

            all_users.append({
                "user_id": syn_id,
                "full_name": name,
                "gender": gender,
                "age": rng.randint(20, 32),
                "bio": bio_text,
                "city": city_name,
                "goal": goal_name,
                "interests": chosen_interests,
                "cluster_id": cluster["id"],
                "community": cluster["label"],
                "trust_score": trust_score,
                "toxicity_count": tox_count,
                "is_real": False,
            })

        # 4. Ghi tất cả Users + HAS_INTEREST + LIVES_IN + SEEKS + Vector Embedding lên Neo4j
        for u in all_users:
            embed_input = f"{u['bio']} Sở thích: {', '.join(u['interests'])}"
            vec = bio_engine.embed_list(embed_input)[:64]  # Lưu 64 chiều đầu gọn nhẹ trên node để inspect nhanh
            session.run(
                """
                MERGE (u:User {user_id: $user_id})
                SET u.full_name = $full_name,
                    u.gender = $gender,
                    u.age = $age,
                    u.bio = $bio,
                    u.community = $community,
                    u.cluster_id = $cluster_id,
                    u.trust_score = COALESCE(u.trust_score, $trust_score),
                    u.toxicity_count = COALESCE(u.toxicity_count, $toxicity_count),
                    u.is_real_account = $is_real,
                    u.bio_vector_preview = $vec
                WITH u
                MATCH (c:City {name: $city})
                MERGE (u)-[:LIVES_IN]->(c)
                WITH u
                MATCH (g:DatingGoal {name: $goal})
                MERGE (u)-[:SEEKS]->(g)
                """,
                user_id=u["user_id"],
                full_name=u["full_name"],
                gender=u["gender"],
                age=u["age"],
                bio=u["bio"],
                community=u["community"],
                cluster_id=u["cluster_id"],
                trust_score=u["trust_score"],
                toxicity_count=u.get("toxicity_count", 0),
                is_real=u["is_real"],
                vec=vec,
                city=u["city"],
                goal=u["goal"],
            )
            for pos, interest_name in enumerate(u["interests"]):
                weight = round(1.0 - pos * 0.12, 2)
                session.run(
                    """
                    MATCH (u:User {user_id: $uid}), (i:Interest {name: $iname})
                    MERGE (u)-[r:HAS_INTEREST]->(i)
                    SET r.weight = $weight
                    """,
                    uid=u["user_id"],
                    iname=interest_name,
                    weight=weight,
                )

        # 5. Đồng bộ các cạnh thật từ PostgreSQL (FRIEND_WITH, MATCHED_WITH, LIKED_PROFILE)
        for fr in pg_data["friendships"]:
            session.run(
                """
                MATCH (a:User {user_id: $u1}), (b:User {user_id: $u2})
                MERGE (a)-[r:FRIEND_WITH]->(b)
                SET r.source = 'postgres'
                """,
                u1=fr["u1"],
                u2=fr["u2"],
            )
        for mt in pg_data["matches"]:
            session.run(
                """
                MATCH (a:User {user_id: $u1}), (b:User {user_id: $u2})
                MERGE (a)-[r:MATCHED_WITH]->(b)
                SET r.compatibility_score = COALESCE(r.compatibility_score, 91), r.source = 'postgres'
                """,
                u1=mt["u1"],
                u2=mt["u2"],
            )
        for sw in pg_data["swipes"]:
            session.run(
                """
                MATCH (a:User {user_id: $u1}), (b:User {user_id: $u2})
                MERGE (a)-[r:LIKED_PROFILE]->(b)
                SET r.direction = $direction, r.source = 'postgres'
                """,
                u1=sw["u1"],
                u2=sw["u2"],
                direction=sw["direction"],
            )

        # 6. Tạo mạng lưới tương tác phong phú giữa các cụm (Small-world Social Graph)
        by_cluster: Dict[str, List[Dict[str, Any]]] = {}
        for u in all_users:
            by_cluster.setdefault(u["cluster_id"], []).append(u)

        # 6a. Bạn bè nội cụm + cầu nối liên cụm (bao gồm liên kết với các tài khoản thật)
        for cid, members in by_cluster.items():
            n = len(members)
            for idx, member in enumerate(members):
                # Kết bạn với 2-3 người cùng cụm
                for offset in (1, 2, 4):
                    if n > offset:
                        peer = members[(idx + offset) % n]
                        if peer["user_id"] != member["user_id"]:
                            session.run(
                                """
                                MATCH (a:User {user_id: $u1}), (b:User {user_id: $u2})
                                WHERE a.user_id < b.user_id
                                MERGE (a)-[r:FRIEND_WITH]->(b)
                                SET r.since = COALESCE(r.since, '2026-09')
                                """,
                                u1=min(member["user_id"], peer["user_id"]),
                                u2=max(member["user_id"], peer["user_id"]),
                            )

                # Kết nối hẹn hò (LIKED_PROFILE / MATCHED_WITH / CHATTED_WITH) với người khác giới cùng sở thích hoặc cùng thành phố
                opposite = [
                    cand for cand in all_users
                    if cand["user_id"] != member["user_id"]
                    and cand["gender"] != member["gender"]
                    and (cand["cluster_id"] == cid or cand["city"] == member["city"])
                ]
                if opposite:
                    liked_targets = rng.sample(opposite, k=min(2, len(opposite)))
                    for t_idx, target in enumerate(liked_targets):
                        session.run(
                            """
                            MATCH (a:User {user_id: $u1}), (b:User {user_id: $u2})
                            MERGE (a)-[r:LIKED_PROFILE]->(b)
                            SET r.direction = $dir
                            """,
                            u1=member["user_id"],
                            u2=target["user_id"],
                            dir="SUPER" if t_idx == 0 and idx % 5 == 0 else "RIGHT",
                        )
                        if (idx + t_idx) % 3 == 0:
                            u_min, u_max = sorted([member["user_id"], target["user_id"]])
                            comp_score = rng.randint(84, 97)
                            session.run(
                                """
                                MATCH (a:User {user_id: $u1}), (b:User {user_id: $u2})
                                MERGE (a)-[m:MATCHED_WITH]->(b)
                                SET m.compatibility_score = $score
                                MERGE (a)-[c:CHATTED_WITH]->(b)
                                SET c.msg_count = COALESCE(c.msg_count, $msgs),
                                    c.dominant_emotion = 'Enjoyment',
                                    c.trust_delta_total = COALESCE(c.trust_delta_total, $delta)
                                """,
                                u1=u_min,
                                u2=u_max,
                                score=comp_score,
                                msgs=rng.randint(8, 45),
                                delta=rng.randint(4, 16),
                            )

        # 6b. Cầu nối bạn bè xuyên cụm (Cross-cluster bridges)
        for idx in range(0, len(all_users), 3):
            u1 = all_users[idx]
            u2 = all_users[(idx + 7) % len(all_users)]
            if u1["user_id"] != u2["user_id"]:
                a_id, b_id = sorted([u1["user_id"], u2["user_id"]])
                session.run(
                    """
                    MATCH (a:User {user_id: $u1}), (b:User {user_id: $u2})
                    MERGE (a)-[r:FRIEND_WITH]->(b)
                    SET r.bridge = true
                    """,
                    u1=a_id,
                    u2=b_id,
                )

        # 7. Tạo 60 Bài viết (:Post), Chủ đề (:Hashtag) và lượt tương tác (:REACTED)
        total_posts = 60
        for p_idx in range(total_posts):
            author = all_users[(p_idx * 2) % len(all_users)]
            tpl_text, emotion, delta, tags = SAMPLE_POST_TEMPLATES[p_idx % len(SAMPLE_POST_TEMPLATES)]
            post_id = f"graph-post-{p_idx + 1:03d}"
            session.run(
                """
                MATCH (u:User {user_id: $uid})
                MERGE (p:Post {post_id: $pid})
                SET p.summary = $summary,
                    p.emotion = $emotion,
                    p.trust_delta = $delta
                MERGE (u)-[:POSTED]->(p)
                """,
                uid=author["user_id"],
                pid=post_id,
                summary=tpl_text,
                emotion=emotion,
                delta=delta,
            )
            for tag in tags:
                session.run(
                    """
                    MATCH (p:Post {post_id: $pid})
                    MERGE (h:Hashtag {tag: $tag})
                    MERGE (p)-[:TAGGED]->(h)
                    """,
                    pid=post_id,
                    tag=tag,
                )
            # 4-6 người dùng tương tác (LIKE / LOVE) mỗi bài viết
            reactors = rng.sample(all_users, k=min(5, len(all_users)))
            for r_idx, reactor in enumerate(reactors):
                if reactor["user_id"] == author["user_id"]:
                    continue
                session.run(
                    """
                    MATCH (u:User {user_id: $uid}), (p:Post {post_id: $pid})
                    MERGE (u)-[r:REACTED]->(p)
                    SET r.type = $rtype
                    """,
                    uid=reactor["user_id"],
                    pid=post_id,
                    rtype="LOVE" if r_idx % 2 == 0 else "LIKE",
                )

    summary = graph.get_summary()
    graph.close()
    logger.info(f"Hoàn tất đồng bộ & seed Neo4j: {summary}")
    return summary


if __name__ == "__main__":
    result = run_sync_and_seed(target_total_users=120)
    print("=== KẾT QUẢ ĐỒNG BỘ & SEED ĐỒ THỊ NEO4J ===")
    print(f"Tổng số Nodes         : {result.get('total_nodes')}")
    print(f"Tổng số Relationships : {result.get('total_relationships')}")
    print(f"Điểm Trust trung bình : {result.get('avg_trust_score')}")
    print("Chi tiết Nodes        :", result.get("nodes"))
    print("Chi tiết Relationships:", result.get("relationships"))
