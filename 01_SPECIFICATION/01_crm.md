# 01. CRM — Управление клиентами

## Назначение

Ведение базы клиентов, их контактов, истории взаимодействий и заявок.

## Сущности

### Client
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| firstName     | String   | Имя                               |
| lastName      | String   | Фамилия                           |
| phone         | String   | Телефон (уникальный)              |
| email         | String?  | Email                             |
| address       | String?  | Адрес                             |
| source        | Enum     | Откуда пришёл (сайт, реклама, ...) |
| status        | Enum     | new, active, archived             |
| notes         | Text?    | Заметки                           |
| createdAt     | DateTime |                                   |
| updatedAt     | DateTime |                                   |

### Interaction (обращение)
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| clientId      | UUID     | FK → Client                       |
| type          | Enum     | call, email, message, visit       |
| direction     | Enum     | incoming, outgoing                |
| subject       | String   | Тема                              |
| description   | Text?    |                                   |
| createdAt     | DateTime |                                   |

## API

| Метод | Путь                     | Действие                  |
|-------|--------------------------|---------------------------|
| GET   | /api/clients             | Список (пагинация, фильтр) |
| GET   | /api/clients/:id         | Карточка клиента           |
| POST  | /api/clients             | Создать                    |
| PATCH | /api/clients/:id         | Обновить                   |
| DELETE| /api/clients/:id         | Архивировать               |
| GET   | /api/clients/:id/interactions | История обращений     |
| POST  | /api/clients/:id/interactions | Добавить обращение    |
