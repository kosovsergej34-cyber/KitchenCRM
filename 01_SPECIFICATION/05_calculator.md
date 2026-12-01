# 05. Калькулятор

## Назначение

Расчёт стоимости кухни на основе проекта: материалы, фурнитура, работы, доп. услуги.

## Сущности

### Calculation
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| orderId       | UUID     | FK → Order                        |
| designId      | UUID     | FK → DesignProject                |
| version       | Int      | Версия расчёта                    |
| status        | Enum     | draft, final                      |
| totalCost     | Decimal  | Итог                              |
| breakdown     | JSON     | Детализация по статьям            |
| createdAt     | DateTime |                                   |

### PriceItem (прейскурант)
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| category      | Enum     | material, hardware, work, service |
| name          | String   | Наименование                      |
| unit          | String   | шт, м, м², комплект               |
| unitPrice     | Decimal  | Цена за единицу                   |
| isActive      | Boolean  |                                   |

## Логика расчёта

```
totalCost = Σ(materials) + Σ(hardware) + Σ(works) + Σ(services) + markup
```

Коэффициент наценки (margin) задаётся в настройках.

## API

| Метод | Путь                          | Действие            |
|-------|-------------------------------|---------------------|
| GET   | /api/calculations             | Список              |
| GET   | /api/calculations/:id         | Детали расчёта      |
| POST  | /api/calculations             | Создать расчёт      |
| POST  | /api/calculations/:id/finalize| Утвердить как final |
| GET   | /api/price-items              | Прейскурант         |
| POST  | /api/price-items              | Добавить позицию    |
| PATCH | /api/price-items/:id          | Обновить цену       |
