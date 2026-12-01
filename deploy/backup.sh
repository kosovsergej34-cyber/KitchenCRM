#!/bin/bash
# Резервное копирование Kitchen CRM
# Запуск: ./deploy/backup.sh
# Добавить в crontab: 0 2 * * * /path/to/deploy/backup.sh

set -e

BACKUP_DIR="/backups/kitchen-crm"
DATE=$(date +%Y-%m-%d_%H%M%S)
COMPOSE_FILE="deploy/beget-docker-compose.yml"

mkdir -p $BACKUP_DIR

echo "📦 Backup Kitchen CRM — $DATE"

# Backup PostgreSQL
echo "  Дамп PostgreSQL..."
docker-compose -f $COMPOSE_FILE exec -T db pg_dump -U ${DB_USER:-kitchen} ${DB_NAME:-kitchen_crm} | gzip > "$BACKUP_DIR/db_${DATE}.sql.gz"

# Backup MinIO (через mc или aws cli)
echo "  Дамп S3 (MinIO)..."
# Если установлен mc: mc mirror local/kitchen-crm $BACKUP_DIR/s3_$DATE

# Удаление бэкапов старше 30 дней
find $BACKUP_DIR -name "*.sql.gz" -mtime +30 -delete

echo "✅ Backup завершён: $BACKUP_DIR/db_${DATE}.sql.gz"
echo "   Размер: $(du -h "$BACKUP_DIR/db_${DATE}.sql.gz" | cut -f1)"
