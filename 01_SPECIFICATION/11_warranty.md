# 11. Гарантия

## Назначение

Учёт гарантийных обязательств, приём и обработка гарантийных обращений.

## Сущности

### Warranty
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| orderId       | UUID     | FK → Order                        |
| startDate     | DateTime | Начало гарантии (дата сдачи)      |
| durationMonths| Int      | Срок (по умолчанию 24)            |
| endDate       | DateTime | Вычисляется                       |
| status        | Enum     | active, expired, voided           |

### WarrantyClaim (обращение по гарантии)
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| warrantyId    | UUID     | FK → Warranty                     |
| description   | Text     | Описание проблемы                 |
| status        | Enum     | submitted, reviewed, in_repair,   |
|               |          | resolved, rejected                |
| createdAt     | DateTime |                                   |
| resolvedAt    | DateTime?|                                   |

## API

| Метод | Путь                            | Действие            |
|-------|---------------------------------|---------------------|
| GET   | /api/warranties                 | Список гарантий     |
| GET   | /api/warranties/:id             | Детали              |
| POST  | /api/warranties                 | Создать (при сдаче) |
| POST  | /api/warranties/:id/claims      | Гарантийное обращение |
| PATCH | /api/warranties/claims/:id      | Обновить статус     |
