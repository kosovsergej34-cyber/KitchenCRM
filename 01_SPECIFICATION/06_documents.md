# 06. Документы

## Назначение

Генерация и хранение документов: договоры, спецификации, акты, счета.

## Сущности

### Document
| Поле          | Тип      | Описание                          |
|---------------|----------|-----------------------------------|
| id            | UUID     | PK                                |
| orderId       | UUID     | FK → Order                        |
| type          | Enum     | contract, specification, act,     |
|               |          | invoice, warranty_certificate     |
| number        | String   | Номер документа                   |
| status        | Enum     | draft, sent, signed, archived     |
| fileUrl       | String   | Ссылка на файл (S3)               |
| signedAt      | DateTime?|                                   |
| createdAt     | DateTime |                                   |

## Шаблоны

Документы генерируются из шаблонов (docx / pdf) подстановкой данных заказа.

| Тип               | Шаблон                 | Источник данных            |
|-------------------|------------------------|----------------------------|
| Договор           | contract_template.docx | Order + Client + Calc      |
| Спецификация      | spec_template.docx     | OrderItem + Calculation    |
| Акт приёмки       | act_template.docx      | Order (completed)          |
| Счёт              | invoice_template.pdf   | Finance + Order            |
| Гарантийный талон | warranty_template.docx | Warranty                   |

## API

| Метод | Путь                          | Действие              |
|-------|-------------------------------|-----------------------|
| GET   | /api/documents                | Список (по заказу)    |
| GET   | /api/documents/:id            | Метаданные            |
| POST  | /api/documents/generate       | Сгенерировать из шаблона |
| PATCH | /api/documents/:id/status     | Сменить статус        |
| GET   | /api/documents/:id/download   | Скачать файл          |
