-- Синхронизация схемы и миграций: недостающие enum-типы.
-- В init-миграции часть колонок-статусов создана как TEXT, а Prisma-схема
-- объявляет enum — запросы Prisma Client падали с 42704 (type does not exist).
-- Преобразование выполняется с USING-кастом: существующие данные сохраняются.

-- CreateEnum
CREATE TYPE "ClientSource" AS ENUM ('WEBSITE', 'ADVERTISING', 'REFERRAL', 'WALK_IN', 'CALL', 'OTHER');
CREATE TYPE "ClientStatus" AS ENUM ('NEW', 'ACTIVE', 'ARCHIVED');
CREATE TYPE "InteractionType" AS ENUM ('CALL', 'EMAIL', 'MESSAGE', 'VISIT');
CREATE TYPE "InteractionDirection" AS ENUM ('INCOMING', 'OUTGOING');
CREATE TYPE "DocumentStatus" AS ENUM ('DRAFT', 'SENT', 'SIGNED', 'ARCHIVED');
CREATE TYPE "DiscrepancyStatus" AS ENUM ('REPORTED', 'IN_REVIEW', 'RESOLVED', 'REJECTED');
CREATE TYPE "DeliveryStatus" AS ENUM ('PLANNED', 'IN_TRANSIT', 'DELIVERED', 'FAILED');
CREATE TYPE "InstallationStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ISSUES');
CREATE TYPE "WarrantyStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'VOIDED');
CREATE TYPE "AutomationStatus" AS ENUM ('ACTIVE', 'DISABLED', 'ERROR');
CREATE TYPE "ExecutionStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCESS', 'FAILED', 'SKIPPED', 'AWAITING_CONFIRM');
CREATE TYPE "MessageDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED');

-- AlterColumn TEXT -> enum (данные сохраняются через USING-каст)
ALTER TABLE "clients"
  ALTER COLUMN "source" DROP DEFAULT,
  ALTER COLUMN "source" TYPE "ClientSource" USING ("source"::"ClientSource"),
  ALTER COLUMN "source" SET DEFAULT 'OTHER',
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "ClientStatus" USING ("status"::"ClientStatus"),
  ALTER COLUMN "status" SET DEFAULT 'NEW';

ALTER TABLE "interactions"
  ALTER COLUMN "type" TYPE "InteractionType" USING ("type"::"InteractionType"),
  ALTER COLUMN "direction" TYPE "InteractionDirection" USING ("direction"::"InteractionDirection");

ALTER TABLE "documents"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "DocumentStatus" USING ("status"::"DocumentStatus"),
  ALTER COLUMN "status" SET DEFAULT 'DRAFT';

ALTER TABLE "consent_records"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "ConsentStatus" USING ("status"::"ConsentStatus"),
  ALTER COLUMN "status" SET DEFAULT 'ACTIVE';

ALTER TABLE "deliveries"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "DeliveryStatus" USING ("status"::"DeliveryStatus"),
  ALTER COLUMN "status" SET DEFAULT 'PLANNED';

ALTER TABLE "installations"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "InstallationStatus" USING ("status"::"InstallationStatus"),
  ALTER COLUMN "status" SET DEFAULT 'PLANNED';

ALTER TABLE "invoices"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "InvoiceStatus" USING ("status"::"InvoiceStatus"),
  ALTER COLUMN "status" SET DEFAULT 'ISSUED';

ALTER TABLE "message_logs"
  ALTER COLUMN "deliveryStatus" DROP DEFAULT,
  ALTER COLUMN "deliveryStatus" TYPE "MessageDeliveryStatus" USING ("deliveryStatus"::"MessageDeliveryStatus"),
  ALTER COLUMN "deliveryStatus" SET DEFAULT 'PENDING';

ALTER TABLE "production_discrepancies"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "DiscrepancyStatus" USING ("status"::"DiscrepancyStatus"),
  ALTER COLUMN "status" SET DEFAULT 'REPORTED';

ALTER TABLE "purchase_deliveries"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "PurchaseDeliveryStatus" USING ("status"::"PurchaseDeliveryStatus"),
  ALTER COLUMN "status" SET DEFAULT 'PENDING';

ALTER TABLE "purchase_requests"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "PurchaseRequestStatus" USING ("status"::"PurchaseRequestStatus"),
  ALTER COLUMN "status" SET DEFAULT 'DRAFT';

ALTER TABLE "tax_receipts"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "ReceiptStatus" USING ("status"::"ReceiptStatus"),
  ALTER COLUMN "status" SET DEFAULT 'NOT_FORMED';

ALTER TABLE "warranties"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "WarrantyStatus" USING ("status"::"WarrantyStatus"),
  ALTER COLUMN "status" SET DEFAULT 'ACTIVE';

ALTER TABLE "warranty_claims"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "ClaimStatus" USING ("status"::"ClaimStatus"),
  ALTER COLUMN "status" SET DEFAULT 'SUBMITTED';

ALTER TABLE "automation_rules"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "AutomationStatus" USING ("status"::"AutomationStatus"),
  ALTER COLUMN "status" SET DEFAULT 'ACTIVE';

ALTER TABLE "automation_executions"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "ExecutionStatus" USING ("status"::"ExecutionStatus"),
  ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- Лишний enum из init-миграции (в схеме не используется)
DROP TYPE IF EXISTS "DeliveryStatus_msg";
