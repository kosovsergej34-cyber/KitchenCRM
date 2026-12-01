# 09. Доставка и монтаж

## Назначение

Управление логистикой доставки мебели на объект и монтажом (сборкой) у клиента.

## Сущности

### Delivery
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| orderId       | UUID     | FK → Order                        |
| address       | String   | Адрес доставки                    |
| scheduledAt   | DateTime | Дата/время                        |
| status        | Enum     | planned, in_transit, delivered,   |
|               |          | failed                            |
| driverName    | String?  | Водитель                          |
| vehiclePlate  | String?  | Машина                            |
| completedAt   | DateTime?|                                   |

### Installation (монтаж)
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| orderId       | UUID     | FK → Order                        |
| teamLeadId     | UUID    | FK → User (бригадир)              |
| address       | String   |                                   |
| scheduledAt   | DateTime |                                   |
| status        | Enum     | planned, in_progress, completed,  |
|               |          | issues                            |
| completedAt   | DateTime?|                                   |
| notes         | Text?    | Замечания по монтажу              |

## API

| Метод | Путь                          | Действие            |
|-------|-------------------------------|---------------------|
| GET   | /api/deliveries               | Список              |
| POST  | /api/deliveries               | Назначить доставку  |
| PATCH | /api/deliveries/:id/status    | Сменить статус      |
| GET   | /api/installations            | Список монтажей     |
| POST  | /api/installations            | Назначить монтаж    |
| PATCH | /api/installations/:id/status | Завершить монтаж    |
