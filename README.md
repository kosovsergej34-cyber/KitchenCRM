# Kitchen CRM

Единая система управления мебельным бизнесом — полный цикл изготовления кухонь на заказ.

## Назначение

Управление полным циклом: от первичной заявки до сдачи объекта и гарантийного обслуживания.

## Технологии

| Слой | Технология |
|------|-----------|
| Frontend | React 18 + TypeScript + Vite + Ant Design |
| Backend | Node.js + Express + TypeScript |
| Database | PostgreSQL 15 (локальный демо: SQLite) |
| ORM | Prisma 7 |
| API | REST `/api/v1` |
| Auth | JWT (access 15m + refresh 7d), RBAC (8 ролей) |
| Storage | S3-compatible |
| Validation | Zod |
| Tests | Vitest (49 тестов) |
| Deployment | Docker Compose |

## Структура

```
KitchenCRM/
├── 01_SPECIFICATION/          # 29 документов спецификации
│   ├── TZ-05_BUSINESS_LOGIC/  # Бизнес-логика (4 файла)
│   ├── TZ-07_BAZIS/           # Интеграция БАЗИС (4 файла)
│   ├── TZ-07_SECURITY/        # Безопасность (4 файла)
│   └── TZ-08_TESTING/         # Тестирование (4 файла)
├── backend/                   # 25 модулей, 1028 строк Prisma-схемы
├── frontend/                  # 24 страницы React
├── Dockerfile                 # Multi-stage build
├── docker-compose.yml         # PostgreSQL + MinIO + backend + frontend
└── README.md
```

## Безопасность

- **Регистрация пользователей** — только владельцем (ADMIN). Нет публичной регистрации.
- **Rate limiting** — 100 запросов / 15 минут / IP; порт API привязан к loopback — внешний трафик только через Nginx.
- **Helmet** — CSP, HSTS, frame-ancestors:none.
- **JWT** — access 15 минут + refresh 7 дней с ротацией; logout отзывает refresh-токен.
- **Разделение токенов** — staff (`aud=kitchen-crm:staff`) и portal (`aud=kitchen-crm:portal`); клиентский токен не даёт доступа к внутреннему API.
- **RBAC** — deny-by-default: каждый роутер имеет явную матрицу ролей; ownership-фильтры (замерщик/монтажник/подрядчик видят только своё).
- **State machine заказа** — переходы только вперёд, предусловия (договор, предоплата 50%) проверяются по данным БД.
- **Файлы** — выдача signed URL только по метаданным `file_objects` с проверкой владения; знание S3-ключа не даёт доступа.
- **OTP портала** — `crypto.randomInt`, атомарное потребление кода, лимит попыток; в production SMS через провайдера (`SMS_PROVIDER=smsc`).
- **Пароли** — bcrypt (12 rounds).
- **Docker** — пароли через env variables, обязательные `DB_PASSWORD`, `JWT_SECRET`.
- **Клиентский портал** — отдельная аутентификация и отдельный API-клиент, доступ только к своим заказам.
- **152-ФЗ** — отзыв согласия выполняет фактическое обезличивание ПДн (если нет активных заказов).

## Запуск (production)

```bash
# 1. Создать .env с обязательными переменными:
cat > .env << EOF
DB_NAME=kitchen_crm
DB_USER=kitchen
DB_PASSWORD=STRONG_PASSWORD_HERE
JWT_SECRET=RANDOM_64_CHAR_STRING
S3_ACCESS_KEY=minio_access_key
S3_SECRET_KEY=minio_secret_key
S3_BUCKET=kitchen-crm
CORS_ORIGIN=https://your-domain.ru
EOF

# 2. Запустить:
docker-compose up --build -d

# 3. Создать администратора (первый запуск):
docker-compose exec backend npx tsx prisma/seed.ts
```

## Запуск (локальная разработка)

```bash
# Backend
cd backend
cp .env.example .env  # отредактировать DATABASE_URL на SQLite
npm install
npx prisma generate
npx prisma db push
npm run dev  # http://localhost:4000/api/v1/health

# Frontend
cd frontend
npm install
npm run dev  # http://localhost:5173
```

## API

Base URL: `/api/v1`

| Модуль | Путь | Назначение |
|--------|------|-----------|
| Auth | /api/v1/auth | JWT login/refresh/profile |
| Clients | /api/v1/clients | CRM |
| Orders | /api/v1/orders | Заказы (20 статусов) |
| Measurements | /api/v1/measurements | Замеры |
| Designs | /api/v1/designs | Проектирование + версии |
| Calculator | /api/v1/calculations | Калькулятор + прейскурант |
| Documents | /api/v1/documents | Договоры, акты, счета |
| Production | /api/v1/production | Задания + подрядчики |
| Finance | /api/v1/finance | Платежи, счета, сводка |
| Costs | /api/v1/costs | Себестоимость, прибыль, маржа |
| Purchases | /api/v1/purchases | Закупки, поставщики |
| Delivery | /api/v1/deliveries | Доставка |
| Installation | /api/v1/installations | Монтаж |
| Warranty | /api/v1/warranties | Гарантия |
| Analytics | /api/v1/analytics | Дашборд, отчёты |
| Stages | /api/v1/stages | 20 этапов заказа |
| Discrepancies | /api/v1/discrepancies | Контроль расхождений |
| Audit | /api/v1/audit | История действий |
| Automations | /api/v1/automations | Правила + выполнения |
| Changes | /api/v1/changes | Управление изменениями |
| Taxes | /api/v1/taxes | НПД, чеки |
| Bazis | /api/v1/bazis | БАЗИС-интеграция |
| Messages | /api/v1/messages | Единый журнал сообщений |
| Calendar | /api/v1/calendar | Календарь событий |
| Consents | /api/v1/consents | Согласия на ПД |
| Portal | /api/v1/portal | Клиентский кабинет |

## Основные направления

1. CRM · 2. Заказы · 3. Замеры · 4. Проектирование · 5. Калькулятор
6. Документы · 7. Производство · 8. Финансы · 9. Доставка и монтаж
10. Клиентский кабинет · 11. Гарантия · 12. Аналитика

Подробная документация: `01_SPECIFICATION/`
