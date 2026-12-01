# 07. Производство

## Назначение

Передача заказов на стороннее производство, контроль сроков и статусов изготовления.

## Сущности

### ProductionJob
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| orderId       | UUID     | FK → Order                        |
| partnerId     | UUID?    | FK → ProductionPartner            |
| status        | Enum     | queued, accepted, in_progress,    |
|               |          | quality_check, ready, shipped     |
| deadline      | DateTime | Срок изготовления                 |
| startedAt     | DateTime?|                                   |
| completedAt   | DateTime?|                                   |
| notes         | Text?    |                                   |

### ProductionPartner (стороннее производство)
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| name          | String   | Название                          |
| contactPerson | String   | Контакт                           |
| phone         | String   |                                   |
| email         | String?  |                                   |
| isActive      | Boolean  |                                   |

## API

| Метод | Путь                              | Действие              |
|-------|-----------------------------------|-----------------------|
| GET   | /api/production/jobs              | Список заданий        |
| GET   | /api/production/jobs/:id          | Детали                |
| POST  | /api/production/jobs              | Создать задание       |
| PATCH | /api/production/jobs/:id/status   | Сменить статус        |
| GET   | /api/production/partners          | Список производств    |
| POST  | /api/production/partners          | Добавить партнёра     |
