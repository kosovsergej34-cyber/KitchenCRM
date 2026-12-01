#!/bin/bash
# Резервное копирование Kitchen CRM — PostgreSQL + S3, с верификацией.
# crontab: 0 2 * * * /path/to/repo/deploy/backup.sh >> /var/log/kitchen-crm-backup.log 2>&1
#
# Гарантии:
#  - дамп PostgreSQL проверяется: целостность gzip, маркер завершения pg_dump,
#    тестовое восстановление во временную БД с подсчётом таблиц;
#  - резервирование S3 ОБЯЗАТЕЛЬНО: отсутствие mc или ошибка mirror —
#    это ошибка бэкапа (exit 1), а не «пропущено» (отключается только
#    явным SKIP_S3_BACKUP=1);
#  - старые копии удаляются ТОЛЬКО после успешного нового бэкапа.

set -Eeuo pipefail

BACKUP_DIR="${BACKUP_DIR:-/backups/kitchen-crm}"
DATE=$(date +%Y-%m-%d_%H%M%S)
COMPOSE_FILE="deploy/beget-docker-compose.yml"
ENV_FILE=".env"
RETENTION_DAYS="${RETENTION_DAYS:-30}"

fail() { echo "ERROR: $*" >&2; exit 1; }

[[ -f "$ENV_FILE" ]] || fail ".env не найден в корне репозитория (запускайте из корня)"
set -a
# shellcheck disable=SC1091
source "$ENV_FILE"
set +a

: "${DB_USER:?DB_USER must be set in .env}"
: "${DB_NAME:?DB_NAME must be set in .env}"
: "${S3_ACCESS_KEY:?S3_ACCESS_KEY must be set in .env}"
: "${S3_SECRET_KEY:?S3_SECRET_KEY must be set in .env}"
S3_BUCKET="${S3_BUCKET:-kitchen-crm}"

if docker compose version >/dev/null 2>&1; then
  COMPOSE=(docker compose --project-directory . -f "$COMPOSE_FILE")
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE=(docker-compose --project-directory . -f "$COMPOSE_FILE")
else
  fail "ни 'docker compose', ни 'docker-compose' не найдены"
fi

mkdir -p "$BACKUP_DIR"
echo "=== Backup Kitchen CRM — $DATE ==="

# ── 1. PostgreSQL dump ──
DB_DUMP="$BACKUP_DIR/db_${DATE}.sql.gz"
echo "[1/4] Дамп PostgreSQL -> $DB_DUMP"
"${COMPOSE[@]}" exec -T db pg_dump -U "$DB_USER" "$DB_NAME" | gzip > "$DB_DUMP"

# Верификация дампа: непустой, целый gzip, маркер завершения pg_dump
[[ -s "$DB_DUMP" ]] || fail "дамп пустой: $DB_DUMP"
gzip -t "$DB_DUMP" || fail "дамп повреждён (gzip -t): $DB_DUMP"
if ! gzip -dc "$DB_DUMP" | tail -n 20 | grep -q "PostgreSQL database dump complete"; then
  fail "дамп оборван: нет маркера 'PostgreSQL database dump complete'"
fi

# ── 2. Тестовое восстановление во временную БД ──
VERIFY_DB="backup_verify_$(date +%s)"
echo "[2/4] Тестовое восстановление в $VERIFY_DB"
"${COMPOSE[@]}" exec -T db createdb -U "$DB_USER" "$VERIFY_DB" \
  || fail "не удалось создать временную БД для проверки восстановления"

cleanup_verify_db() {
  "${COMPOSE[@]}" exec -T db dropdb -U "$DB_USER" --if-exists "$VERIFY_DB" >/dev/null 2>&1 || true
}
trap cleanup_verify_db EXIT

if ! gzip -dc "$DB_DUMP" | "${COMPOSE[@]}" exec -T db psql -q -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$VERIFY_DB" >/dev/null; then
  fail "восстановление дампа во временную БД завершилось ошибкой — бэкап непригоден"
fi

SRC_TABLES=$("${COMPOSE[@]}" exec -T db psql -tA -U "$DB_USER" -d "$DB_NAME" \
  -c "SELECT count(*) FROM pg_tables WHERE schemaname='public'")
RESTORED_TABLES=$("${COMPOSE[@]}" exec -T db psql -tA -U "$DB_USER" -d "$VERIFY_DB" \
  -c "SELECT count(*) FROM pg_tables WHERE schemaname='public'")
if [[ "$SRC_TABLES" != "$RESTORED_TABLES" ]]; then
  fail "после восстановления таблиц $RESTORED_TABLES, в источнике $SRC_TABLES — бэкап неполон"
fi
cleanup_verify_db
trap - EXIT
echo "      Восстановление проверено: $RESTORED_TABLES таблиц"

# ── 3. S3 (MinIO) ──
if [[ "${SKIP_S3_BACKUP:-0}" == "1" ]]; then
  echo "[3/4] S3 backup пропущен (SKIP_S3_BACKUP=1)"
else
  echo "[3/4] Зеркалирование S3 -> $BACKUP_DIR/s3_${DATE}"
  command -v mc >/dev/null 2>&1 \
    || fail "MinIO Client (mc) не установлен — S3-бэкап обязателен. Установите mc или задайте SKIP_S3_BACKUP=1 осознанно."
  mc alias set kcrm http://127.0.0.1:9000 "$S3_ACCESS_KEY" "$S3_SECRET_KEY" >/dev/null \
    || fail "mc alias: не удалось подключиться к MinIO на 127.0.0.1:9000"
  mc mirror --overwrite "kcrm/$S3_BUCKET" "$BACKUP_DIR/s3_${DATE}" \
    || fail "mc mirror завершился с ошибкой — S3-бэкап неполон"

  # Верификация: число объектов совпадает
  SRC_OBJECTS=$(mc ls --recursive "kcrm/$S3_BUCKET" 2>/dev/null | wc -l | tr -d ' ')
  DST_OBJECTS=$(find "$BACKUP_DIR/s3_${DATE}" -type f 2>/dev/null | wc -l | tr -d ' ')
  if [[ "$SRC_OBJECTS" != "$DST_OBJECTS" ]]; then
    fail "S3: объектов в бакете $SRC_OBJECTS, в копии $DST_OBJECTS — зеркало неполно"
  fi
  echo "      S3 проверен: $DST_OBJECTS объектов"
fi

# ── 4. Ротация старых копий (только после успешного бэкапа) ──
echo "[4/4] Ротация копий старше $RETENTION_DAYS дней"
find "$BACKUP_DIR" -name "*.sql.gz" -mtime +"$RETENTION_DAYS" -delete 2>/dev/null || true
find "$BACKUP_DIR" -maxdepth 1 -type d -name "s3_*" -mtime +"$RETENTION_DAYS" -exec rm -rf {} + 2>/dev/null || true

echo "=== Backup OK: $DB_DUMP ==="
