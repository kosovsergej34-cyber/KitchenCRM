# 08. Финансы

## Назначение

Учёт платежей по заказам, контроль оплат, формирование счетов, финансовая отчётность.

## Сущности

### Payment
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| orderId       | UUID     | FK → Order                        |
| amount        | Decimal  | Сумма                             |
| type          | Enum     | prepayment, milestone, final, refund |
| method        | Enum     | cash, card, transfer              |
| status        | Enum     | pending, completed, failed        |
| paidAt        | DateTime?|                                   |
| createdAt     | DateTime |                                   |

### Invoice (счёт)
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| orderId       | UUID     | FK → Order                        |
| number        | String   | Номер                             |
| amount        | Decimal  | Сумма к оплате                    |
| status        | Enum     | issued, paid, cancelled           |
| dueDate       | DateTime | Срок оплаты                       |
| createdAt     | DateTime |                                   |

## Контроль оплат

- `paidAmount` заказа = Σ completed payments.
- Заказ можно перевести в `production` только если `paidAmount >= 50% totalAmount` (предоплата).
- Финальная оплата — перед `installation` или после (настраивается).

## API

| Метод | Путь                    | Действие            |
|-------|-------------------------|---------------------|
| GET   | /api/payments           | Список платежей     |
| POST  | /api/payments           | Регистрация платежа |
| PATCH | /api/payments/:id       | Обновить            |
| GET   | /api/invoices           | Список счетов       |
| POST  | /api/invoices           | Выставить счёт      |
| GET   | /api/finance/summary    | Сводка по периодам  |
