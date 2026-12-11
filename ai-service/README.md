# 🤖 Unified AI & Hybrid GraphRAG Hub — Matching Social Network

Microservice FastAPI hợp nhất **3 mô hình AI** của nhóm cùng **Cơ sở dữ liệu đồ thị Neo4j 5** và **Kiến trúc Hybrid GraphRAG**:

## 📁 Kiến trúc thư mục

```text
ai-service/
├── main.py                      # Unified FastAPI Hub (Port 5001)
├── emotion_trust_engine.py      # Model 2: PhoBERT v2 Emotion & Trust Score (+ Lexical Fallback)
├── bio_embedding_engine.py      # Model 3: Multilingual-E5 ONNX Bio Embedding (+ N-gram Fallback)
├── neo4j_graph.py               # Neo4j 5 Multi-hop Graph Client & Real-time Trust Updater
├── rag_engine.py                # Hybrid GraphRAG (E5 Vector + Neo4j Graph + Trust + Gemini LLM)
├── sync_and_seed_neo4j.py       # Đồng bộ PostgreSQL -> Neo4j & Seed đồ thị đa cụm (~60 Users, 6 Node types, 400+ Edges)
├── neo4j_demo_queries.cypher    # Bộ câu lệnh Cypher trình chiếu bảo vệ đồ án trên Neo4j Browser
├── chat_moderation/             # Model 1: PhoBERT Chat Moderation (Toxic / Hate Speech)
├── emotion_trust/               # Mã nguồn huấn luyện & cấu hình gốc Model 2
└── matching_bio/                # Mã nguồn ONNX gốc Model 3
```

## 🔌 Danh sách API Endpoints (`Port 5001`)

- `GET  /health` — Kiểm tra trạng thái cả 3 Model AI, kết nối Neo4j và cấu hình Gemini RAG.
- `POST /evaluate` & `POST /evaluate-batch` — **Model 1**: Kiểm duyệt tin nhắn độc hại/căm thù thời gian thực.
- `POST /emotion-trust/predict` & `POST /emotion-trust/batch` (hoặc `/api/v1/predict`) — **Model 2**: Phân tích 7 cảm xúc & điểm biến thiên độ tin cậy (`trust_delta`).
- `POST /matching-bio/embed` & `POST /matching-bio/score` (hoặc `/score`) — **Model 3**: Vector hóa tiểu sử/sở thích (384 chiều) & chấm điểm tương đồng ngữ nghĩa.
- `GET  /graph/summary` — Thống kê toàn bộ Nodes, Relationships và điểm Trust trung bình trên Neo4j.
- `POST /graph/interaction` — Cập nhật thời gian thực cảm xúc tin nhắn, cờ độc hại và `trust_score` lên Neo4j.
- `POST /rag/insight` — **Hybrid GraphRAG**: Phân tích mức tương hợp tổng hợp, điểm chung đa bước trên Neo4j và sinh lời giải thích tự nhiên.
- `POST /rag/icebreakers` — **Hybrid GraphRAG**: Sinh 3 câu mở đầu cuộc trò chuyện cá nhân hóa.
- `POST /rag/recommend` — **Hybrid GraphRAG**: Xếp hạng gợi ý ghép đôi từ đồ thị Neo4j + E5 + Trust Score.

## 🖥️ Cách mở Neo4j Browser từ Laptop (0% RAM trên Laptop)

Chạy lệnh SSH Tunnel trên CMD/PowerShell:
```cmd
ssh -i "C:\Users\ADMIN\.ssh\id_ed25519_matching_vps" -L 7474:localhost:7474 -L 7687:localhost:7687 builder@160.191.50.25
```
Sau đó mở trình duyệt truy cập `http://localhost:7474` và dán các truy vấn trong file `neo4j_demo_queries.cypher`.
