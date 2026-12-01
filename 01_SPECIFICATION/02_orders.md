# 02. Заказы

## Назначение

Управление заказами от создания до закрытия. Заказ — центральная сущность, связывающая все модули.

## Сущности

### Order
| Поле          | Тип      | Описание                                  |
|---------------|----------|-------------------------------------------|
| id            | UUID     | PK                                        |
| number        | String   | Человекочитаемый номер (KC-2026-0001)     |
| clientId      | UUID     | FK → Client                               |
| status        | Enum     | created, measured, designed, calculated,  |
|               |          | contracted, production, delivery,         |
|               |          | installation, completed, warranty, closed |
| managerId     | UUID?    | FK → User (ответственный менеджер)        |
| totalAmount   | Decimal  | Итоговая сумма                             |
| paidAmount    | Decimal  | Оплачено                                  |
| createdAt     | DateTime |                                           |
| updatedAt     | DateTime |                                           |

### OrderItem (позиция в заказе)
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| orderId       | UUID     | FK → Order                        |
| name          | String   | Наименование (кухонный гарнитур)  |
| specification | JSON     | Параметры (длина, цвет, фурнитура)|
| quantity      | Int      | Количество                        |
| unitPrice     | Decimal  | Цена за единицу                   |

## Статусная модель

```
created → measured → designed → calculated → contracted →
production → delivery → installation → completed → warranty → closed
```

## API

| Метод | Путь                | Действие              |
|-------|---------------------|-----------------------|
| GET   | /api/orders         | Список (фильтр по статусу) |
| GET   | /api/orders/:id     | Карточка заказа        |
| POST  | /api/orders         | Создать                |
| PATCH | /api/orders/:id     | Обновить / сменить статус |
| PATCH | /api/orders/:id/status | Сменить статус       |
| DELETE| /api/orders/:id     | Отменить               |
| GET   | /api/orders/:id/items | Позиции заказа       |
| POST  | /api/orders/:id/items | Добавить позицию    |
