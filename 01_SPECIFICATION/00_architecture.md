# Архитектура Kitchen CRM

## Обзор

Монолитное приложение с модульной архитектурой, развёртываемое в Docker.

```
┌─────────────┐   REST    ┌──────────────────┐   Prisma    ┌──────────────┐
│  Frontend   │ ────────► │     Backend       │ ──────────► │ PostgreSQL   │
│  React+TS   │ ◄──────── │  Node.js+TS       │ ◄────────── │              │
│  Vite SPA   │           │  Express          │             └──────────────┘
└─────────────┘           └────────┬──────────┘
                                   │
                          ┌────────┴─────────┐
                          │  S3 (MinIO/AWS)  │  ── файлы, документы, чертежи
                          └──────────────────┘
```

## Стек

| Слой        | Технология                         |
|-------------|------------------------------------|
| Frontend    | React 18 + TypeScript + Vite       |
| UI          | Ant Design / MUI                   |
| State       | React Query + Zustand              |
| Backend     | Node.js + Express + TypeScript     |
| ORM         | Prisma 8                           |
| Database    | PostgreSQL 15                      |
| Auth        | JWT (access + refresh)             |
| Storage     | S3-compatible (MinIO для dev)      |
| Validation  | Zod                                |
| Deployment  | Docker Compose                     |
| Tests       | Vitest (frontend + backend)        |

## Структура монорепозитория

```
KitchenCRM/
├── 01_SPECIFICATION/        # Документация модулей
├── backend/
│   ├── prisma/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/           # Конфиг, env, logger
│   │   ├── middleware/       # auth, error, validate
│   │   ├── utils/            # helpers
│   │   └── modules/          # 12 доменных модулей
│   │       ├── auth/
│   │       ├── clients/
│   │       ├── orders/
│   │       ├── measurements/
│   │       ├── design/
│   │       ├── calculator/
│   │       ├── documents/
│   │       ├── production/
│   │       ├── finance/
│   │       ├── delivery/
│   │       ├── portal/
│   │       ├── warranty/
│   │       └── analytics/
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── api/
│   │   ├── hooks/
│   │   ├── types/
│   │   └── utils/
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
└── README.md
```

## Принципы

1. **Доменные модули** — каждый из 12 разделов изолирован в `src/modules/<name>/` со своим router, service, schema.
2. **REST** — стандартные маршруты `GET /api/<resource>`, `POST`, `PATCH`, `DELETE`.
3. **Единый формат ответа** — `{ data, error, message }`.
4. **Валидация на входе** — Zod-схемы для каждого маршрута.
5. **Миграции** — Prisma Migrate, схема в `schema.prisma`.
6. **Переменные окружения** — все секреты через `.env`, никогда в код.

## Жизненный цикл заказа (сквозной процесс)

```
Заявка → Клиент → Замер → Проектирование → Калькуляция →
Договор → Производство → Доставка → Монтаж → Гарантия
```

Каждый этап — отдельный модуль, но все привязаны к `Order` через `orderId`.
