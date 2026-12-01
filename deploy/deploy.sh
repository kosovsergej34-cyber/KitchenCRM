#!/bin/bash
# Развёртывание Kitchen CRM на Beget VPS
# Использование: ./deploy/deploy.sh

set -eo pipefail

COMPOSE_FILE="deploy/beget-docker-compose.yml"

# Загрузка .env
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
else
  echo "❌ Файл .env не найден. Создайте его по образцу backend/.env.example"
  exit 1
fi

# Проверка обязательных переменных
for var in DB_PASSWORD JWT_SECRET S3_ACCESS_KEY S3_SECRET_KEY; do
  val=$(eval echo "\$$var")
  if [ -z "$val" ] || [ "$val" = "GENERATE_RANDOM_64_CHAR_STRING_HERE" ]; then
    echo "❌ $var должна быть установлена в .env"
    exit 1
  fi
done

echo "🚀 Развертывание Kitchen CRM..."

# Сборка и запуск
docker-compose -f $COMPOSE_FILE up --build -d

echo "⏳ Ожидание PostgreSQL..."
until docker-compose -f $COMPOSE_FILE exec -T db pg_isready -U ${DB_USER:-kitchen} 2>/dev/null; do
  sleep 2
done

echo "📐 Применение миграций..."
docker-compose -f $COMPOSE_FILE exec -T backend npx prisma migrate deploy

echo "✅ Развертывание завершено"
echo "   Внутренний кабинет: https://crm.kosovmebel.ru"
echo "   Клиентский кабинет: https://client.kosovmebel.ru"
echo "   API: https://crm.kosovmebel.ru/api/v1/health"
