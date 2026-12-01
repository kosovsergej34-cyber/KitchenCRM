#!/bin/bash
# Безопасное развёртывание Kitchen CRM на Beget VPS.
# Запускать из корня репозитория: bash deploy/deploy.sh

set -Eeuo pipefail

COMPOSE_FILE="deploy/beget-docker-compose.yml"
ENV_FILE=".env"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: .env not found in repository root."
  exit 1
fi

# .env — доверенный конфигурационный файл владельца сервера.
set -a
# shellcheck disable=SC1091
source "$ENV_FILE"
set +a

required_vars=(
  DB_NAME DB_USER DB_PASSWORD DATABASE_URL JWT_SECRET
  S3_ACCESS_KEY S3_SECRET_KEY S3_BUCKET CORS_ORIGIN
  SEED_ADMIN_EMAIL SEED_ADMIN_PASSWORD
)

for var in "${required_vars[@]}"; do
  if [[ -z "${!var:-}" ]]; then
    echo "ERROR: required variable $var is empty in .env."
    exit 1
  fi
done

jwt_bytes=$(LC_ALL=C printf '%s' "$JWT_SECRET" | wc -c | tr -d ' ')
if (( jwt_bytes < 32 )); then
  echo "ERROR: JWT_SECRET must contain at least 32 bytes."
  exit 1
fi

if [[ "$DATABASE_URL" != *"@db:5432/"* ]]; then
  echo "ERROR: DATABASE_URL must point to the Docker service db:5432."
  echo "URL-encode special characters in the database username/password."
  exit 1
fi

# ── Проверка SSL-сертификатов ДО запуска Nginx ──
# frontend-контейнер монтирует /etc/letsencrypt; без действующих сертификатов
# nginx не поднимется (или поднимется с протухшим сертификатом).
SSL_DOMAINS=(crm.kosovmebel.ru client.kosovmebel.ru)
SSL_MIN_DAYS="${SSL_MIN_DAYS:-14}"
for domain in "${SSL_DOMAINS[@]}"; do
  cert="/etc/letsencrypt/live/${domain}/fullchain.pem"
  key="/etc/letsencrypt/live/${domain}/privkey.pem"
  if [[ ! -r "$cert" || ! -r "$key" ]]; then
    echo "ERROR: SSL certificate for ${domain} not found (${cert})."
    echo "Issue it first: certbot certonly --standalone -d ${domain}"
    exit 1
  fi
  if ! openssl x509 -checkend 0 -noout -in "$cert" >/dev/null 2>&1; then
    echo "ERROR: SSL certificate for ${domain} has EXPIRED. Renew: certbot renew"
    exit 1
  fi
  if ! openssl x509 -checkend $(( SSL_MIN_DAYS * 86400 )) -noout -in "$cert" >/dev/null 2>&1; then
    echo "WARNING: SSL certificate for ${domain} expires in less than ${SSL_MIN_DAYS} days. Schedule: certbot renew"
  fi
  expiry=$(openssl x509 -enddate -noout -in "$cert" | cut -d= -f2)
  echo "SSL ${domain}: valid until ${expiry}"
done

# docker compose (v2 plugin) или docker-compose (standalone) — что есть на сервере
if docker compose version >/dev/null 2>&1; then
  COMPOSE=(docker compose --project-directory . -f "$COMPOSE_FILE")
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE=(docker-compose --project-directory . -f "$COMPOSE_FILE")
else
  echo "ERROR: ни 'docker compose', ни 'docker-compose' не найдены."
  exit 1
fi

echo "Starting Kitchen CRM production stack..."
"${COMPOSE[@]}" config --quiet
"${COMPOSE[@]}" up --build -d

echo "Waiting for PostgreSQL..."
for attempt in $(seq 1 60); do
  if "${COMPOSE[@]}" exec -T db pg_isready -U "$DB_USER" -d "$DB_NAME" >/dev/null 2>&1; then
    break
  fi
  if (( attempt == 60 )); then
    echo "ERROR: PostgreSQL did not become ready in 120 seconds."
    "${COMPOSE[@]}" logs --tail=100 db
    exit 1
  fi
  sleep 2
done

echo "Waiting for backend migrations and API startup..."
for attempt in $(seq 1 90); do
  if "${COMPOSE[@]}" exec -T backend node -e "fetch('http://127.0.0.1:4000/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; then
    # Первичное создание OWNER (идемпотентно, без демо-данных seed)
    echo "Ensuring OWNER account exists..."
    if ! "${COMPOSE[@]}" exec -T backend node dist/scripts/createOwner.js; then
      echo "ERROR: не удалось создать OWNER. Проверьте SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD."
      exit 1
    fi
    echo "Deployment completed."
    echo "CRM: https://crm.kosovmebel.ru"
    echo "Client portal: https://client.kosovmebel.ru"
    echo "API: https://crm.kosovmebel.ru/api/v1/health"
    exit 0
  fi
  if (( attempt == 90 )); then
    echo "ERROR: backend did not become healthy in 180 seconds."
    "${COMPOSE[@]}" logs --tail=150 backend
    exit 1
  fi
  sleep 2
done
