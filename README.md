# Kitchen CRM

Единая система управления мебельным бизнесом — полный цикл изготовления кухонь на заказ.

## Назначение

Управление полным циклом: от первичной заявки до сдачи объекта и гарантийного обслуживания.

## Технологии

| Слой | Технология |
|------|-----------|
| Frontend | React 18 + TypeScript + Vite + Ant Design |
| Backend | Node.js + Express + TypeScript |
| Database | PostgreSQL 17 |
| ORM | Prisma 7 |
| API | REST `/api/v1` |
| Auth | JWT (access 15m + refresh 7d), RBAC |
| Storage | S3-compatible |
| Validation | Zod |
| Tests | Vitest |
| Deployment | Docker Compose |

## Структура

```
KitchenCRM/
├── 01_SPECIFICATION/          # Документы спецификации
├── backend/                   # Backend и Prisma
├── frontend/                  # React SPA
├── deploy/                    # Production-конфигурация Beget
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## Запуск (production, Beget VPS)

1. Создать файл `.env` в корне репозитория. Не добавлять его в Git:

```dotenv
DB_NAME=kitchen_crm
DB_USER=kitchen
DB_PASSWORD=REPLACE_WITH_STRONG_DB_PASSWORD
# В DATABASE_URL пароль должен быть URL-кодирован (например, @ -> %40, # -> %23).
DATABASE_URL=postgresql://kitchen:URL_ENCODED_PASSWORD@db:5432/kitchen_crm?schema=public

JWT_SECRET=REPLACE_WITH_RANDOM_64_HEX_CHARACTERS
CORS_ORIGIN=https://crm.kosovmebel.ru,https://client.kosovmebel.ru

S3_ACCESS_KEY=REPLACE_WITH_RANDOM_ACCESS_KEY
S3_SECRET_KEY=REPLACE_WITH_RANDOM_SECRET_KEY
S3_BUCKET=kitchen-crm

SEED_ADMIN_EMAIL=owner@your-domain.ru
SEED_ADMIN_PASSWORD=REPLACE_WITH_UNIQUE_STRONG_ADMIN_PASSWORD

# SMS для OTP клиентского портала (обязательно в production,
# иначе вход клиентов вернёт 503). Поддерживается smsc.ru.
SMS_PROVIDER=smsc
SMSC_LOGIN=REPLACE_WITH_SMSC_LOGIN
SMSC_PASSWORD=REPLACE_WITH_SMSC_PASSWORD
```

2. Сгенерировать секреты на сервере:

```bash
openssl rand -hex 32
openssl rand -base64 36
```

3. Из корня репозитория запустить:

```bash
bash deploy/deploy.sh
```

Скрипт проверяет env и SSL-сертификаты, поднимает стек, ждёт миграции и health,
затем идемпотентно создаёт первого OWNER из `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`
(без демонстрационных данных — seed на production не нужен).

Docker entrypoint выполняет только версионные миграции через `prisma migrate deploy` перед стартом API. Скрипт ожидает PostgreSQL и проверяет готовность API; повторный запуск миграций вручную не требуется.

**Важно:**
- Не запускайте `prisma/seed.ts` на рабочей базе: seed содержит демонстрационные заказы, клиентов и справочники.
- MinIO опубликован только на loopback VPS (`127.0.0.1:9000/9001`); backend обращается к нему по внутренней Docker-сети.
- В `DATABASE_URL` специальные символы пароля должны быть percent-encoded. В `DB_PASSWORD` для PostgreSQL указывается исходный пароль.
- Перед первым production-развёртыванием и перед обновлениями обязательно создать и проверить резервную копию PostgreSQL и S3: `bash deploy/backup.sh` (скрипт проверяет дамп тестовым восстановлением и сверяет число объектов S3).
- `deploy/deploy.sh` проверяет наличие и срок действия SSL-сертификатов Let's Encrypt для обоих доменов ДО запуска Nginx. Выпустить заранее: `certbot certonly --standalone -d crm.kosovmebel.ru -d client.kosovmebel.ru`.
- При применении миграции уникальных номеров на существующей базе: миграция сама проверяет дубликаты номеров (documents/invoices/purchases) и останавливается с перечнем, если они есть.

## Безопасность

- **Регистрация пользователей** — только владельцем (OWNER). Нет публичной регистрации.
- **Rate limiting** — целевые лимиты на критичных endpoint'ах: вход 20/15 мин, refresh 120/15 мин, запрос OTP-кода 5/15 мин, проверка кода 15/15 мин (по IP) + cooldown 60 сек и максимум 5 SMS/час на номер телефона. Порт API привязан к loopback — внешний трафик только через Nginx.
- **Helmet** — CSP, HSTS, frame-ancestors:none.
- **JWT** — access 15 минут + refresh 7 дней с ротацией; logout отзывает refresh-токен.
- **Разделение токенов** — staff (`aud=kitchen-crm:staff`) и portal (`aud=kitchen-crm:portal`); клиентский токен не даёт доступа к внутреннему API.
- **RBAC** — deny-by-default: каждый роутер имеет явную матрицу ролей; ownership-фильтры (замерщик/монтажник/подрядчик видят только своё).
- **State machine заказа** — переходы только вперёд, предусловия (договор, предоплата 50%) проверяются по данным БД.
- **Файлы** — выдача signed URL только по метаданным `file_objects` с проверкой владения; знание S3-ключа не даёт доступа.
- **OTP портала** — `crypto.randomInt`, атомарное потребление кода, лимит попыток; в production SMS через провайдера (`SMS_PROVIDER=smsc`).
- **Пароли** — bcrypt (12 rounds).
- **Клиентский портал** — отдельная аутентификация и отдельный API-клиент, доступ только к своим заказам.
- **152-ФЗ** — отзыв согласия выполняет фактическое обезличивание ПДн (если нет активных заказов).

## Локальный запуск на Windows (Docker)

Пошаговая проверенная инструкция: **[LOCAL_RUN_WINDOWS.md](LOCAL_RUN_WINDOWS.md)**
(включая обход блокировки Docker Hub и типовые проблемы).

## Локальная разработка

Требуется запущенный PostgreSQL и файл `backend/.env`:

```dotenv
DATABASE_URL=postgresql://kitchen:password@localhost:5432/kitchen_crm?schema=public
JWT_SECRET=dev-secret-minimum-32-characters-long!!
NODE_ENV=development
```

```bash
cd backend
npm ci
npx prisma generate
npx prisma migrate deploy
npm run seed          # демо-данные (только для разработки)
npm run dev           # API на :4000

# В отдельном терминале
cd frontend
npm ci
npm run dev           # Vite на :5173, proxy /api -> :4000
```

API: `/api/v1`; проверка состояния: `/api/v1/health`.

Подробная документация: `01_SPECIFICATION/`.
