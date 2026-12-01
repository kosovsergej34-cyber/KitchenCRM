# Запуск Kitchen CRM на Windows (проверенная процедура)

Эта процедура прошла полную проверку 01.12.2026 на Windows + Docker Desktop
(PowerShell). Сквозной цикл заказа проверен вручную от заявки до гарантии.

## Требования

- Docker Desktop (запущен)
- Git

## Первый запуск

### 1. Код

```powershell
cd $HOME\KitchenCRM
git pull
```

(первый раз: `git clone https://github.com/kosovsergej34-cyber/KitchenCRM.git`)

### 2. Файл .env в корне (однократно)

```powershell
$jwt = -join ((48..57)+(97..122) | Get-Random -Count 64 | ForEach-Object {[char]$_})
@"
DB_PASSWORD=kitchen_local_2026
JWT_SECRET=$jwt
S3_ACCESS_KEY=minio_access_2026
S3_SECRET_KEY=minio_secret_2026_long
SEED_ADMIN_EMAIL=owner@kitchen-crm.local
SEED_ADMIN_PASSWORD=MyOwner-2026!
"@ | Out-File -FilePath .env -Encoding ascii
```

### 3. Образы из зеркала (Docker Hub заблокирован для РФ)

Выполняется один раз; дальше образы в локальном кеше:

```powershell
docker pull dockerhub.timeweb.cloud/library/node:22-alpine
docker tag  dockerhub.timeweb.cloud/library/node:22-alpine node:22-alpine
docker pull dockerhub.timeweb.cloud/library/nginx:1.27-alpine
docker tag  dockerhub.timeweb.cloud/library/nginx:1.27-alpine nginx:1.27-alpine
docker pull dockerhub.timeweb.cloud/library/postgres:17-alpine
docker tag  dockerhub.timeweb.cloud/library/postgres:17-alpine postgres:17-alpine
```

MinIO НЕ нужен: локальный compose работает без него (файлы и PDF — в
volume `backend_storage`). S3-профиль включается отдельно:
`docker compose --profile s3 up -d` + `S3_ENDPOINT=http://minio:9000` в .env.

### 4. Сборка и запуск

```powershell
docker compose up --build -d
docker compose ps        # должно быть 3 контейнера running
```

### 5. Владелец и демо-данные (однократно на чистую БД)

```powershell
docker compose exec backend node dist/scripts/createOwner.js
docker compose exec backend npx tsx prisma/seed.ts
```

## Адреса и доступы

| Что | Адрес | Логин |
|-----|-------|-------|
| CRM | http://localhost:8080 | owner@kitchen-crm.local / MyOwner-2026! |
| CRM (менеджер, из seed) | — | manager@kitchen-crm.ru / dev-password |
| Клиентский портал | http://localhost:8080/portal | +79997654321, код 123456 |

## Ежедневное использование

```powershell
docker compose up -d      # запустить (данные сохраняются)
docker compose stop       # остановить
```

## Обновление после изменений в GitHub

```powershell
git pull
docker compose up --build -d
```

и в браузере Ctrl+F5.

## Диагностика

```powershell
docker compose ps                     # статусы контейнеров
docker compose logs backend --tail 30 # логи API
docker compose logs db --tail 10      # логи БД
```

Проверка входа без браузера:

```powershell
$body = @{ email = "owner@kitchen-crm.local"; password = "MyOwner-2026!" } | ConvertTo-Json
Invoke-RestMethod -Uri http://localhost:8080/api/v1/auth/login -Method Post -ContentType "application/json" -Body $body
```

## Известные грабли (уже решены, но если повторятся)

| Симптом | Причина | Лечение |
|---------|---------|---------|
| `pull access denied` при сборке | Docker Hub блокирует РФ | Шаг 3 (зеркало Timeweb) |
| backend в Restarting, `P1000 Authentication failed` | Старый volume pgdata с другим паролем | `docker compose down -v` и заново шаги 4–5 |
| «Неверный email или пароль» | Владелец создан со случайным паролем (старый compose без SEED_ADMIN_*) | `docker compose exec db psql -U kitchen -d kitchen_crm -c "DELETE FROM users WHERE email='owner@kitchen-crm.local';"` затем шаг 5 |
| 502 Bad Gateway | backend ещё стартует или упал | Подождать 20 сек; `docker compose logs backend` |
| Конфликт порта 5432 | Старый контейнер postgres | `docker rm -f <имя-старого-контейнера>` |

## Полный сброс (удаляет ВСЕ данные)

```powershell
docker compose down -v
docker compose up --build -d
# затем снова шаг 5
```
