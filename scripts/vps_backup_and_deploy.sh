#!/usr/bin/env bash
# ==============================================================================
# QUY TRÌNH SAO LƯU (BACKUP) & TRIỂN KHAI UNIFIED AI + NEO4J + GRAPHRAG TRÊN VPS
# Tuân thủ chuẩn 5 bước vận hành an toàn tại /opt/msn-vps-demo
# ==============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/msn-vps-demo}"
PROJECT_NAME="${PROJECT_NAME:-msn-vps-demo}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP_DIR="${HOME}/backups/msn_${TIMESTAMP}"

echo "=================================================================="
echo "[1/5] SAO LƯU AN TOÀN (DATABASE + SOURCE + DOCKER IMAGES)"
echo "=================================================================="
mkdir -p "${BACKUP_DIR}"

# 1.1 Sao lưu PostgreSQL (pg_dump nén gzip)
PG_CONTAINER="$(docker ps --filter "name=${PROJECT_NAME}-postgres" --format "{{.Names}}" | head -n 1)"
if [[ -n "${PG_CONTAINER}" ]]; then
  echo "-> Đang dump PostgreSQL từ container ${PG_CONTAINER}..."
  docker exec "${PG_CONTAINER}" pg_dumpall -U postgres | gzip > "${BACKUP_DIR}/postgres_full_${TIMESTAMP}.sql.gz"
  echo "   [OK] Database backup: ${BACKUP_DIR}/postgres_full_${TIMESTAMP}.sql.gz"
fi

# 1.2 Sao lưu mã nguồn cấu hình hiện tại (bỏ qua model nặng)
echo "-> Đang sao lưu mã nguồn ${APP_DIR}..."
tar --exclude='model' --exclude='model_emotion_trust' --exclude='node_modules' \
    -czf "${BACKUP_DIR}/app_source_${TIMESTAMP}.tar.gz" -C "${APP_DIR}" .
echo "   [OK] Source backup: ${BACKUP_DIR}/app_source_${TIMESTAMP}.tar.gz"

# 1.3 Giữ tag rollback cho các Docker Image đang chạy
for svc in server client ai-service api-gateway; do
  IMG_ID="$(docker images -q "${PROJECT_NAME}-${svc}:latest" 2>/dev/null || true)"
  if [[ -n "${IMG_ID}" ]]; then
    docker tag "${IMG_ID}" "${PROJECT_NAME}-${svc}:rollback_${TIMESTAMP}" || true
  fi
done
echo "   [OK] Đã gắn tag rollback_${TIMESTAMP} cho các Docker Images hiện hành."

echo "=================================================================="
echo "[2/5] CHUẨN BỊ THƯ MỤC MODEL & COMPOSE OVERRIDE CHO NEO4J + AI HUB"
echo "=================================================================="
mkdir -p "${APP_DIR}/model" "${APP_DIR}/model_emotion_trust"

cat > "${APP_DIR}/vps/ai-graphrag.compose.yml" <<'YAML'
services:
  neo4j:
    image: neo4j:5-community
    restart: unless-stopped
    ports:
      - "127.0.0.1:7474:7474"
      - "127.0.0.1:7687:7687"
    environment:
      NEO4J_AUTH: neo4j/${NEO4J_PASSWORD:-neo4j_msn_2026}
      NEO4J_server_memory_heap_initial__size: 256m
      NEO4J_server_memory_heap_max__size: 512m
      NEO4J_server_memory_pagecache_size: 256m
      NEO4J_dbms_usage__report_enabled: "false"
    volumes:
      - neo4j_data:/data
    networks:
      - msn_network
    healthcheck:
      test: ["CMD-SHELL", "wget --no-verbose --tries=1 --spider http://localhost:7474 || exit 1"]
      interval: 15s
      timeout: 8s
      retries: 8

  ai-service:
    environment:
      EMOTION_MODEL_PATH: /app/model_emotion_trust
      E5_MODEL_DIR: /app/model_e5
      AUTO_DOWNLOAD_E5_ONNX: "true"
      NEO4J_URI: bolt://neo4j:7687
      NEO4J_USER: neo4j
      NEO4J_PASSWORD: ${NEO4J_PASSWORD:-neo4j_msn_2026}
      GEMINI_API_KEY: ${GEMINI_API_KEY:-}
      GEMINI_MODEL: ${GEMINI_MODEL:-gemini-2.5-flash}
      DB_HOST: postgres
      DB_PORT: 5432
      DB_NAME: matching_public_demo
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - /opt/msn-vps-demo/model_emotion_trust:/app/model_emotion_trust:ro
      - e5_model_data:/app/model_e5
    depends_on:
      neo4j:
        condition: service_healthy

volumes:
  neo4j_data:
    driver: local
  e5_model_data:
    driver: local
YAML

echo "=================================================================="
echo "[3/5] BUILD & KHỞI ĐỘNG NEO4J, AI-SERVICE, SERVER, CLIENT"
echo "=================================================================="
cd "${APP_DIR}"
ENV_ARGS=()
[[ -f "${APP_DIR}/runtime/.env" ]] && ENV_ARGS+=(--env-file "${APP_DIR}/runtime/.env")
[[ -f "${APP_DIR}/.env.ai" ]] && ENV_ARGS+=(--env-file "${APP_DIR}/.env.ai")

COMPOSE_FILES=(-f docker-compose.yml -f vps/compose.yml -f vps/ai-graphrag.compose.yml)
[[ -f "${APP_DIR}/vps/turn.compose.yml" ]] && COMPOSE_FILES+=(-f vps/turn.compose.yml)

docker compose -p "${PROJECT_NAME}" "${ENV_ARGS[@]}" "${COMPOSE_FILES[@]}" up -d --build neo4j ai-service server client matching-worker

echo "=================================================================="
echo "[4/5] CHẠY MIGRATION DATABASE & SEED ĐỒ THỊ ĐA CỤM NEO4J"
echo "=================================================================="
docker exec "${PROJECT_NAME}-server-1" npm run db:migrate
docker exec "${PROJECT_NAME}-ai-service-1" python sync_and_seed_neo4j.py

echo "=================================================================="
echo "[5/5] KIỂM TRA HEALTH CHECK & TÀI NGUYÊN RAM TRÊN VPS"
echo "=================================================================="
curl -fsS http://127.0.0.1:18080/api/health && echo ""
docker exec "${PROJECT_NAME}-ai-service-1" curl -fsS http://localhost:5001/health && echo ""
docker exec "${PROJECT_NAME}-ai-service-1" curl -fsS http://localhost:5001/graph/summary && echo ""
docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}"
echo ">>> HOÀN TẤT DEPLOY AN TOÀN! Bản sao lưu được lưu tại: ${BACKUP_DIR}"
