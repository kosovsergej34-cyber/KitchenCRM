# 03. Замеры

## Назначение

Управление выездами замерщика: планирование, проведение замера, фиксация результатов.

## Сущности

### Measurement
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| orderId       | UUID     | FK → Order                        |
| measurerId    | UUID     | FK → User (замерщик)              |
| scheduledAt   | DateTime | Запланированное время             |
| completedAt   | DateTime?| Фактическое завершение            |
| status        | Enum     | scheduled, in_progress, completed, cancelled |
| address       | String   | Адрес объекта                     |
| notes         | Text?    | Заметки замерщика                 |

### MeasurementRoom (помещение)
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| measurementId | UUID     | FK → Measurement                  |
| name          | String   | Название (кухня, гостиная)        |
| data          | JSON     | Размеры стен, проёмов, розеток    |

## API

| Метод | Путь                          | Действие            |
|-------|-------------------------------|---------------------|
| GET   | /api/measurements             | Список (по датам)   |
| GET   | /api/measurements/:id         | Детали замера       |
| POST  | /api/measurements             | Назначить замер     |
| PATCH | /api/measurements/:id         | Обновить            |
| PATCH | /api/measurements/:id/complete| Завершить с данными |
| POST  | /api/measurements/:id/rooms   | Добавить помещение  |
