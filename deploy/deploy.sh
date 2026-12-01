#!/bin/bash
# Скрипт развёртывания Kitchen CRM на Beget VPS
# Использование: ./deploy/deploy.sh

set -e

COMPOSE_FILE="deploy/beget-docker-compose.yml"

echo "🚀 Развертывание Kitchen CRM..."

# Проверка .env
if [ ! -f .env ]; then
  echo "❌ Файл .env не найден. Создайте его по образцу .env.example"
  exit 1
fi

# Проверка обязательных переменных
for var in DB_PASSWORD JWT_SECRET S3_ACCESS_KEY S3_SECRET_KEY; do
  if [ -z "${!var}" ] || [ "${!var}" = "GENERATE_RANDOM_64_CHAR_STRING_HERE" ]; then
    echo "❌ $var должна быть установлена в .env"
    exit 1
  fi
done

echo "📦 Сборка и запуск контейнеров..."
docker-compose -f $COMPOSE_FILE up --build -d

echo "⏳ Ожидание запуска PostgreSQL..."
until docker-compose -f $COMPOSE_FILE exec -T db pg_isready -U ${DB_USER:-kitchen}; do
  sleep 2
done

echo "📐 Применение миграций..."
docker-compose -f $COMPOSE_FILE exec -T backend npx prisma migrate deploy

echo "✅ Развертывание завершено"
echo "   Внутренний кабинет: https://crm.kosovmebel.ru"
echo "   Клиентский кабинет: https://client.kosovmebel.ru"
echo "   API: https://crm.kosovmebel.ru/api/v1/health"
