-- Security & integrity hardening
-- 1) Связь подрядчик → учётная запись (скоуп PRODUCTION «только свои задания»)
ALTER TABLE "production_partners" ADD COLUMN "userId" TEXT;
CREATE UNIQUE INDEX "production_partners_userId_key" ON "production_partners"("userId");
ALTER TABLE "production_partners" ADD CONSTRAINT "production_partners_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 2) Статус ARCHIVED для расчётов (версионирование FINAL)
ALTER TYPE "CalculationStatus" ADD VALUE IF NOT EXISTS 'ARCHIVED';

-- ПРЕДПРОВЕРКА: уникальные индексы ниже не создадутся при наличии дублей.
-- Проверяем существующие данные и падаем с понятным сообщением,
-- чтобы оператор устранил дубли ДО применения (вся миграция откатится).
DO $$
DECLARE
  dup_count integer;
  dup_sample text;
BEGIN
  SELECT COUNT(*), MIN(number) INTO dup_count, dup_sample FROM (
    SELECT number FROM "documents" GROUP BY number HAVING COUNT(*) > 1
  ) d;
  IF dup_count > 0 THEN
    RAISE EXCEPTION 'Миграция прервана: % дублирующихся номеров в documents (пример: %). Устраните дубли и повторите.', dup_count, dup_sample;
  END IF;

  SELECT COUNT(*), MIN(number) INTO dup_count, dup_sample FROM (
    SELECT number FROM "invoices" GROUP BY number HAVING COUNT(*) > 1
  ) d;
  IF dup_count > 0 THEN
    RAISE EXCEPTION 'Миграция прервана: % дублирующихся номеров в invoices (пример: %). Устраните дубли и повторите.', dup_count, dup_sample;
  END IF;

  SELECT COUNT(*), MIN(number) INTO dup_count, dup_sample FROM (
    SELECT number FROM "purchase_requests" GROUP BY number HAVING COUNT(*) > 1
  ) d;
  IF dup_count > 0 THEN
    RAISE EXCEPTION 'Миграция прервана: % дублирующихся номеров в purchase_requests (пример: %). Устраните дубли и повторите.', dup_count, dup_sample;
  END IF;

  SELECT COUNT(*), MIN(number) INTO dup_count, dup_sample FROM (
    SELECT number FROM "purchase_deliveries" GROUP BY number HAVING COUNT(*) > 1
  ) d;
  IF dup_count > 0 THEN
    RAISE EXCEPTION 'Миграция прервана: % дублирующихся номеров в purchase_deliveries (пример: %). Устраните дубли и повторите.', dup_count, dup_sample;
  END IF;

  SELECT COUNT(*), MIN("deliveryId" || '/' || "purchaseItemId") INTO dup_count, dup_sample FROM (
    SELECT "deliveryId", "purchaseItemId" FROM "purchase_delivery_items"
    GROUP BY "deliveryId", "purchaseItemId" HAVING COUNT(*) > 1
  ) d;
  IF dup_count > 0 THEN
    RAISE EXCEPTION 'Миграция прервана: % дублирующихся строк поступлений (deliveryId/purchaseItemId, пример: %). Объедините строки и повторите.', dup_count, dup_sample;
  END IF;
END $$;

-- 3) Уникальность номеров на уровне БД
--    (в init-миграции отсутствовала и purchase_requests_number_key из Prisma-схемы)
CREATE UNIQUE INDEX IF NOT EXISTS "purchase_requests_number_key" ON "purchase_requests"("number");
CREATE UNIQUE INDEX "documents_number_key" ON "documents"("number");
CREATE UNIQUE INDEX "invoices_number_key" ON "invoices"("number");
CREATE UNIQUE INDEX "purchase_deliveries_number_key" ON "purchase_deliveries"("number");

-- 4) Запрет дублей строк поступления: одна позиция — одна строка на поступление
CREATE UNIQUE INDEX "purchase_delivery_items_deliveryId_purchaseItemId_key"
  ON "purchase_delivery_items"("deliveryId", "purchaseItemId");

-- 5) Атомарные счётчики номеров (вместо count()+1)
CREATE TABLE "doc_counters" (
    "key" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "doc_counters_pkey" PRIMARY KEY ("key")
);

-- 6) Метаданные файлов: знание S3-ключа не даёт доступа,
--    выдача signed URL проверяет связь файл → заказ → владелец
CREATE TABLE "file_objects" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "orderId" TEXT,
    "uploadedById" TEXT,
    "contentType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_objects_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "file_objects_key_key" ON "file_objects"("key");
ALTER TABLE "file_objects" ADD CONSTRAINT "file_objects_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "file_objects" ADD CONSTRAINT "file_objects_uploadedById_fkey"
  FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
