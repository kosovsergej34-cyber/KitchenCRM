# Kitchen CRM

Единая система управления мебельным бизнесом.

## Назначение

Управление полным циклом изготовления кухонь на заказ:
от первичной заявки до сдачи объекта и гарантийного обслуживания.

## Основные участники

- Владелец бизнеса — проектирование, управление заказами и клиентами.
- Стороннее производство — изготовление мебели.
- Клиент — согласование проекта, документов и оплат.

## Основные технологии

- Frontend: React + TypeScript + Vite + Ant Design.
- Backend: Node.js + Express + TypeScript.
- Database: PostgreSQL (локальный запуск — SQLite через Prisma driver adapter).
- ORM: Prisma 7.
- API: REST.
- Storage: S3-compatible.
- Deployment: Docker Compose.

## Структура проекта

```
KitchenCRM/
├── 01_SPECIFICATION/          # Документация по всем 12 модулям
│   ├── 00_architecture.md
│   ├── 01_crm.md
│   ├── 02_orders.md
│   ├── 03_measurements.md
│   ├── 04_design.md
│   ├── 05_calculator.md
│   ├── 06_documents.md
│   ├── 07_production.md
│   ├── 08_finance.md
│   ├── 09_delivery.md
│   ├── 10_portal.md
│   ├── 11_warranty.md
│   └── 12_analytics.md
├── backend/                   # Node.js + Express + Prisma
│   ├── prisma/
│   │   ├── schema.prisma      # Полная модель данных (20+ таблиц)
│   │   └── seed.ts            # Тестовые данные
│   ├── src/
│   │   ├── config/            # env, logger, prisma client
│   │   ├── middleware/        # auth, validate, error, notFound
│   │   ├── utils/             # response helpers, helpers
│   │   └── modules/           # 12 доменных модулей
│   │       ├── auth/          # JWT аутентификация (login, register, refresh)
│   │       ├── clients/       # CRM: клиенты и обращения
│   │       ├── orders/        # Заказы и позиции
│   │       ├── measurements/  # Замеры и помещения
│   │       ├── design/        # Дизайн-проекты и версии
│   │       ├── calculator/    # Калькулятор и прейскурант
│   │       ├── documents/     # Документы (договоры, акты, счета)
│   │       ├── production/    # Производство и партнёры
│   │       ├── finance/       # Платежи, счета, сводка
│   │       ├── delivery/      # Доставка и монтаж
│   │       ├── portal/        # Клиентский кабинет
│   │       ├── warranty/      # Гарантия и обращения
│   │       └── analytics/     # Аналитика и дашборд
│   ├── prisma.config.ts
│   └── package.json
├── frontend/                  # React + Vite SPA
│   ├── src/
│   │   ├── api/               # axios client + API модули
│   │   ├── components/        # Layout (sidebar + header)
│   │   ├── hooks/             # useAuth (zustand store)
│   │   ├── pages/             # Login, Dashboard, Clients, Orders
│   │   ├── types/             # TypeScript типы
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── nginx.conf             # Production nginx config
│   └── package.json
├── docker-compose.yml         # PostgreSQL + MinIO + backend + frontend
├── Dockerfile                 # Multi-stage build
└── README.md
```

## Быстрый запуск (локально)

### Предварительные требования

- Node.js 22+
- npm 10+

### Backend

```bash
cd backend
npm install
npx prisma generate
npx prisma db push          # создаёт SQLite БД
npx tsx prisma/seed.ts      # заполняет тестовыми данными
npm run dev                 # запускает сервер на http://localhost:4000
```

### Frontend

```bash
cd frontend
npm install
npm run dev                 # запускает на http://localhost:5173
```

### Демо-аккаунты

| Роль       | Email                    | Пароль        |
|------------|--------------------------|---------------|
| Админ      | admin@kitchen-crm.ru     | password123   |
| Менеджер   | manager@kitchen-crm.ru   | password123   |
| Дизайнер   | designer@kitchen-crm.ru  | password123   |
| Замерщик   | measurer@kitchen-crm.ru  | password123   |
| Монтажник  | installer@kitchen-crm.ru | password123   |

## Запуск через Docker

```bash
docker-compose up --build
```

Поднимет:
- PostgreSQL на порту 5432
- MinIO (S3) на порту 9000
- Backend API на порту 4000
- Frontend на порту 8080

## API

Base URL: `http://localhost:4000/api`

| Модуль        | Базовый путь              |
|---------------|---------------------------|
| Auth          | /api/auth                 |
| Clients       | /api/clients              |
| Orders        | /api/orders               |
| Measurements  | /api/measurements         |
| Designs       | /api/designs              |
| Calculator    | /api/calculations         |
| Documents     | /api/documents            |
| Production    | /api/production           |
| Finance       | /api/finance              |
| Delivery      | /api/deliveries           |
| Installation  | /api/installations        |
| Portal        | /api/portal               |
| Warranty      | /api/warranties           |
| Analytics     | /api/analytics            |

Health check: `GET /api/health`

## Основные направления

1. CRM.
2. Заказы.
3. Замеры.
4. Проектирование.
5. Калькулятор.
6. Документы.
7. Производство.
8. Финансы.
9. Доставка и монтаж.
10. Клиентский кабинет.
11. Гарантия.
12. Аналитика.

Подробная документация находится в каталоге `01_SPECIFICATION`.
