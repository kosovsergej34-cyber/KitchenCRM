-- Отдельный статус CANCELLED: отменённый заказ больше не маскируется
-- под CLOSING (успешное закрытие) и учитывается в финансах отдельно.
-- ALTER TYPE ADD VALUE допустим в транзакции (PG 12+): значение
-- не используется в этом же файле.
BEGIN;

ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

COMMIT;
