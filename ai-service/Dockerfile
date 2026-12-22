FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu && \
    pip install --no-cache-dir -r requirements.txt

COPY main.py emotion_trust_engine.py bio_embedding_engine.py neo4j_graph.py rag_engine.py sync_and_seed_neo4j.py ./

ENV HOST=0.0.0.0
ENV PORT=5001
ENV MODEL_PATH=/app/model
ENV EMOTION_MODEL_PATH=/app/model_emotion_trust
ENV E5_MODEL_DIR=/app/model_e5
ENV NEO4J_URI=bolt://neo4j:7687

EXPOSE 5001

HEALTHCHECK --interval=20s --timeout=10s --retries=3 \
  CMD curl -f http://localhost:5001/health || exit 1

CMD ["python", "main.py"]
