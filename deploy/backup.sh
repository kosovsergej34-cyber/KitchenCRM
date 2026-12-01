#!/bin/bash
# Резервное копирование Kitchen CRM — PostgreSQL + S3
# crontab: 0 2 * * * /path/to/deploy/backup.sh

set -e

BACKUP_DIR="/backups/kitchen-crm"
DATE=$(date +%Y-%m-%d_%H%M%S)
COMPOSE_FILE="deploy/beget-docker-compose.yml"

mkdir -p $BACKUP_DIR

echo "📦 Backup Kitchen CRM — $DATE"

# 1. PostgreSQL dump
echo "  Дамп PostgreSQL..."
docker-compose -f $COMPOSE_FILE exec -T db pg_dump -U ${DB_USER:-kitchen} ${DB_NAME:-kitchen_crm} | gzip > "$BACKUP_DIR/db_${DATE}.sql.gz"

# 2. S3 (MinIO) backup через mc (MinIO Client)
# Если mc не установлен, только PostgreSQL
if command -v mc &> /dev/null; then
  echo "  Дамп S3 (MinIO)..."
  mc alias set kcrm http://localhost:9000 ${S3_ACCESS_KEY:-minioadmin} ${S3_SECRET_KEY:-minioadmin} 2>/dev/null || true
  mc mirror --overwrite kcrm/${S3_BUCKET:-kitchen-crm} "$BACKUP_DIR/s3_${DATE}" 2>/dev/null || echo "  S3 backup: mc не настроен, пропущено"
else
  echo "  S3 backup: mc не установлен, пропущено"
fi

# 3. Удаление старых бэкапов (> 30 дней)
find $BACKUP_DIR -name "*.sql.gz" -mtime +30 -delete 2>/dev/null || true
find $BACKUP_DIR -type d -name "s3_*" -mtime +30 -exec rm -rf {} + 2>/dev/null || true

echo "✅ Backup завершён: $BACKUP_DIR/db_${DATE}.sql.gz"
echo "   Размер: $(du -h "$BACKUP_DIR/db_${DATE}.sql.gz" | cut -f1)"
