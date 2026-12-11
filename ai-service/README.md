# 🤖 AI Service Hub — Matching Social Network

Thư mục tập trung toàn bộ **3 mô hình AI** của hệ thống:

## 📁 Cấu trúc thư mục

```text
ai-service/
├── README.md                  # Tài liệu tổng quan 3 AI Services
├── Dockerfile                 # Docker build cho Chat Moderation Service
├── requirements.txt           # Thư viện Python chung
├── main.py                    # Entrypoint mặc định (Chat Moderation - Port 5001)
│
├── chat_moderation/           # 1. PhoBERT Kiểm duyệt Chat (Toxic / Hate Speech)
│   ├── main.py
│   └── model/                 # Chứa model.safetensors (gitignored)
│
├── emotion_trust/             # 2. PhoBERT Chấm điểm Cảm xúc & Độ tin cậy
│   ├── server.py
│   └── outputs/phobert_emotion_trust_v2/
│
└── matching_bio/              # 3. E5 Embedding & Bio Matching Ranking
    ├── embedding_service.py
    └── requirements-embedding.txt
```

## 🚀 Cách chạy từng AI Service

### 1. Chat Moderation (Port `5001`)
```powershell
cd ai-service
python main.py
```

### 2. Emotion & Trust Scoring
```powershell
cd ai-service/emotion_trust
python server.py
```

### 3. Matching Bio Embedding Service
```powershell
cd ai-service/matching_bio
pip install -r requirements-embedding.txt
python embedding_service.py
```
