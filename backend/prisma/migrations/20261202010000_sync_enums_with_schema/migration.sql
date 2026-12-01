-- ЯВНАЯ ТРАНЗАКЦИЯ: Prisma Migrate не оборачивает SQL-миграции PostgreSQL
-- в транзакцию автоматически. BEGIN/COMMIT гарантируют атомарность:
-- при любой ошибке (включая предпроверки) схема не меняется вовсе.
-- Все ALTER TYPE ADD VALUE здесь допустимы в транзакции (PostgreSQL 12+),
-- т.к. новые значения не используются в этом же файле.
BEGIN;

-- Синхронизация схемы и миграций: недостающие enum-типы.
-- В init-миграции часть колонок-статусов создана как TEXT, а Prisma-схема
-- объявляет enum — запросы Prisma Client падали с 42704 (type does not exist).
--
-- ИДЕМПОТЕНТНОСТЬ: создание типов guarded (duplicate_object), конвертация
-- колонки выполняется ТОЛЬКО если колонка ещё TEXT — повторный запуск
-- и частично применённое состояние безопасны.
--
-- ВАЛИДАЦИЯ ДАННЫХ: перед конвертацией каждой колонки проверяется, что
-- все существующие значения входят в целевой enum; иначе миграция
-- останавливается с перечнем неизвестных значений ДО изменения схемы.

-- ── 0. Создание недостающих типов (идемпотентно) ──
DO $$ BEGIN
  CREATE TYPE "ClientSource" AS ENUM ('WEBSITE', 'ADVERTISING', 'REFERRAL', 'WALK_IN', 'CALL', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "ClientStatus" AS ENUM ('NEW', 'ACTIVE', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "InteractionType" AS ENUM ('CALL', 'EMAIL', 'MESSAGE', 'VISIT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "InteractionDirection" AS ENUM ('INCOMING', 'OUTGOING');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "DocumentStatus" AS ENUM ('DRAFT', 'SENT', 'SIGNED', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "DiscrepancyStatus" AS ENUM ('REPORTED', 'IN_REVIEW', 'RESOLVED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "DeliveryStatus" AS ENUM ('PLANNED', 'IN_TRANSIT', 'DELIVERED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "InstallationStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ISSUES');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "WarrantyStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'VOIDED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "AutomationStatus" AS ENUM ('ACTIVE', 'DISABLED', 'ERROR');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "ExecutionStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCESS', 'FAILED', 'SKIPPED', 'AWAITING_CONFIRM');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "MessageDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── 1. Предпроверка данных: все значения должны входить в целевые enum ──
DO $$
DECLARE
  bad_count integer;
  bad_sample text;
BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='clients' AND column_name='source') = 'text' THEN
    SELECT COUNT(*), MIN("source") INTO bad_count, bad_sample FROM "clients"
      WHERE "source" IS NOT NULL
        AND "source" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='ClientSource');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: clients.source содержит % значений вне enum ClientSource (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='clients' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "clients"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='ClientStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: clients.status содержит % значений вне enum ClientStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='interactions' AND column_name='type') = 'text' THEN
    SELECT COUNT(*), MIN("type") INTO bad_count, bad_sample FROM "interactions"
      WHERE "type" IS NOT NULL
        AND "type" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='InteractionType');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: interactions.type содержит % значений вне enum InteractionType (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='interactions' AND column_name='direction') = 'text' THEN
    SELECT COUNT(*), MIN("direction") INTO bad_count, bad_sample FROM "interactions"
      WHERE "direction" IS NOT NULL
        AND "direction" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='InteractionDirection');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: interactions.direction содержит % значений вне enum InteractionDirection (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='documents' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "documents"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='DocumentStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: documents.status содержит % значений вне enum DocumentStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='consent_records' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "consent_records"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='ConsentStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: consent_records.status содержит % значений вне enum ConsentStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='deliveries' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "deliveries"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='DeliveryStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: deliveries.status содержит % значений вне enum DeliveryStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='installations' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "installations"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='InstallationStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: installations.status содержит % значений вне enum InstallationStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='invoices' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "invoices"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='InvoiceStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: invoices.status содержит % значений вне enum InvoiceStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='message_logs' AND column_name='deliveryStatus') = 'text' THEN
    SELECT COUNT(*), MIN("deliveryStatus") INTO bad_count, bad_sample FROM "message_logs"
      WHERE "deliveryStatus" IS NOT NULL
        AND "deliveryStatus" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='MessageDeliveryStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: message_logs.deliveryStatus содержит % значений вне enum MessageDeliveryStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='production_discrepancies' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "production_discrepancies"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='DiscrepancyStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: production_discrepancies.status содержит % значений вне enum DiscrepancyStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='purchase_deliveries' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "purchase_deliveries"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='PurchaseDeliveryStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: purchase_deliveries.status содержит % значений вне enum PurchaseDeliveryStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='purchase_requests' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "purchase_requests"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='PurchaseRequestStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: purchase_requests.status содержит % значений вне enum PurchaseRequestStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='tax_receipts' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "tax_receipts"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='ReceiptStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: tax_receipts.status содержит % значений вне enum ReceiptStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='warranties' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "warranties"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='WarrantyStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: warranties.status содержит % значений вне enum WarrantyStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='warranty_claims' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "warranty_claims"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='ClaimStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: warranty_claims.status содержит % значений вне enum ClaimStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='automation_rules' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "automation_rules"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='AutomationStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: automation_rules.status содержит % значений вне enum AutomationStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='automation_executions' AND column_name='status') = 'text' THEN
    SELECT COUNT(*), MIN("status") INTO bad_count, bad_sample FROM "automation_executions"
      WHERE "status" IS NOT NULL
        AND "status" NOT IN (SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='ExecutionStatus');
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Миграция прервана: automation_executions.status содержит % значений вне enum ExecutionStatus (пример: "%"). Исправьте данные и повторите.', bad_count, bad_sample;
    END IF;
  END IF;
END $$;

-- ── 2. Конвертация TEXT -> enum (только если колонка ещё TEXT; USING-каст сохраняет данные) ──
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='clients' AND column_name='source') = 'text' THEN
    ALTER TABLE "clients" ALTER COLUMN "source" DROP DEFAULT;
    ALTER TABLE "clients" ALTER COLUMN "source" TYPE "ClientSource" USING ("source"::"ClientSource");
    ALTER TABLE "clients" ALTER COLUMN "source" SET DEFAULT 'OTHER';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='clients' AND column_name='status') = 'text' THEN
    ALTER TABLE "clients" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "clients" ALTER COLUMN "status" TYPE "ClientStatus" USING ("status"::"ClientStatus");
    ALTER TABLE "clients" ALTER COLUMN "status" SET DEFAULT 'NEW';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='interactions' AND column_name='type') = 'text' THEN
    ALTER TABLE "interactions" ALTER COLUMN "type" TYPE "InteractionType" USING ("type"::"InteractionType");
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='interactions' AND column_name='direction') = 'text' THEN
    ALTER TABLE "interactions" ALTER COLUMN "direction" TYPE "InteractionDirection" USING ("direction"::"InteractionDirection");
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='documents' AND column_name='status') = 'text' THEN
    ALTER TABLE "documents" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "documents" ALTER COLUMN "status" TYPE "DocumentStatus" USING ("status"::"DocumentStatus");
    ALTER TABLE "documents" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='consent_records' AND column_name='status') = 'text' THEN
    ALTER TABLE "consent_records" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "consent_records" ALTER COLUMN "status" TYPE "ConsentStatus" USING ("status"::"ConsentStatus");
    ALTER TABLE "consent_records" ALTER COLUMN "status" SET DEFAULT 'ACTIVE';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='deliveries' AND column_name='status') = 'text' THEN
    ALTER TABLE "deliveries" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "deliveries" ALTER COLUMN "status" TYPE "DeliveryStatus" USING ("status"::"DeliveryStatus");
    ALTER TABLE "deliveries" ALTER COLUMN "status" SET DEFAULT 'PLANNED';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='installations' AND column_name='status') = 'text' THEN
    ALTER TABLE "installations" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "installations" ALTER COLUMN "status" TYPE "InstallationStatus" USING ("status"::"InstallationStatus");
    ALTER TABLE "installations" ALTER COLUMN "status" SET DEFAULT 'PLANNED';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='invoices' AND column_name='status') = 'text' THEN
    ALTER TABLE "invoices" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "invoices" ALTER COLUMN "status" TYPE "InvoiceStatus" USING ("status"::"InvoiceStatus");
    ALTER TABLE "invoices" ALTER COLUMN "status" SET DEFAULT 'ISSUED';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='message_logs' AND column_name='deliveryStatus') = 'text' THEN
    ALTER TABLE "message_logs" ALTER COLUMN "deliveryStatus" DROP DEFAULT;
    ALTER TABLE "message_logs" ALTER COLUMN "deliveryStatus" TYPE "MessageDeliveryStatus" USING ("deliveryStatus"::"MessageDeliveryStatus");
    ALTER TABLE "message_logs" ALTER COLUMN "deliveryStatus" SET DEFAULT 'PENDING';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='production_discrepancies' AND column_name='status') = 'text' THEN
    ALTER TABLE "production_discrepancies" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "production_discrepancies" ALTER COLUMN "status" TYPE "DiscrepancyStatus" USING ("status"::"DiscrepancyStatus");
    ALTER TABLE "production_discrepancies" ALTER COLUMN "status" SET DEFAULT 'REPORTED';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='purchase_deliveries' AND column_name='status') = 'text' THEN
    ALTER TABLE "purchase_deliveries" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "purchase_deliveries" ALTER COLUMN "status" TYPE "PurchaseDeliveryStatus" USING ("status"::"PurchaseDeliveryStatus");
    ALTER TABLE "purchase_deliveries" ALTER COLUMN "status" SET DEFAULT 'PENDING';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='purchase_requests' AND column_name='status') = 'text' THEN
    ALTER TABLE "purchase_requests" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "purchase_requests" ALTER COLUMN "status" TYPE "PurchaseRequestStatus" USING ("status"::"PurchaseRequestStatus");
    ALTER TABLE "purchase_requests" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='tax_receipts' AND column_name='status') = 'text' THEN
    ALTER TABLE "tax_receipts" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "tax_receipts" ALTER COLUMN "status" TYPE "ReceiptStatus" USING ("status"::"ReceiptStatus");
    ALTER TABLE "tax_receipts" ALTER COLUMN "status" SET DEFAULT 'NOT_FORMED';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='warranties' AND column_name='status') = 'text' THEN
    ALTER TABLE "warranties" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "warranties" ALTER COLUMN "status" TYPE "WarrantyStatus" USING ("status"::"WarrantyStatus");
    ALTER TABLE "warranties" ALTER COLUMN "status" SET DEFAULT 'ACTIVE';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='warranty_claims' AND column_name='status') = 'text' THEN
    ALTER TABLE "warranty_claims" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "warranty_claims" ALTER COLUMN "status" TYPE "ClaimStatus" USING ("status"::"ClaimStatus");
    ALTER TABLE "warranty_claims" ALTER COLUMN "status" SET DEFAULT 'SUBMITTED';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='automation_rules' AND column_name='status') = 'text' THEN
    ALTER TABLE "automation_rules" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "automation_rules" ALTER COLUMN "status" TYPE "AutomationStatus" USING ("status"::"AutomationStatus");
    ALTER TABLE "automation_rules" ALTER COLUMN "status" SET DEFAULT 'ACTIVE';
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name='automation_executions' AND column_name='status') = 'text' THEN
    ALTER TABLE "automation_executions" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "automation_executions" ALTER COLUMN "status" TYPE "ExecutionStatus" USING ("status"::"ExecutionStatus");
    ALTER TABLE "automation_executions" ALTER COLUMN "status" SET DEFAULT 'PENDING';
  END IF;
END $$;

-- ── 3. Лишний enum из init-миграции (в схеме не используется) ──
DROP TYPE IF EXISTS "DeliveryStatus_msg";

COMMIT;
