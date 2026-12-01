import { ORDER_STATUS_FLOW } from '../utils/order-status.js';

/**
 * Единый сервис переходов статуса заказа.
 * Используется orders/stages/production/finance/documents — все изменения
 * статуса заказа должны проходить через transitionOrder()/assertTransition().
 *
 * Правила:
 *  - переходы назад запрещены (откат — только вручную владельцем через forceStatus);
 *  - предусловия TRANSITION_RULES проверяются фактически по данным БД.
 */

// Минимальный интерфейс клиента (PrismaClient или TransactionClient)
type Db = {
  order: { findUnique: (args: any) => Promise<any>; update: (args: any) => Promise<any> };
  orderStage: { updateMany: (args: any) => Promise<any> };
  calculation: { findFirst: (args: any) => Promise<any> };
  document: { findFirst: (args: any) => Promise<any> };
  productionJob: { findFirst: (args: any) => Promise<any> };
  delivery: { findFirst: (args: any) => Promise<any> };
  installation: { findFirst: (args: any) => Promise<any> };
};

export function statusIndex(status: string): number {
  return ORDER_STATUS_FLOW.indexOf(status as (typeof ORDER_STATUS_FLOW)[number]);
}

export const PREPAYMENT_THRESHOLD = 0.5;

async function hasFinalCalculation(db: Db, orderId: string): Promise<boolean> {
  return Boolean(await db.calculation.findFirst({ where: { orderId, status: 'FINAL' } }));
}

async function hasSignedContract(db: Db, orderId: string): Promise<boolean> {
  return Boolean(await db.document.findFirst({ where: { orderId, type: 'CONTRACT', status: 'SIGNED' } }));
}

export function isPrepaymentSatisfied(order: { totalAmount: unknown; paidAmount: unknown }): boolean {
  const total = Number(order.totalAmount);
  const paid = Number(order.paidAmount);
  return total > 0 && paid >= total * PREPAYMENT_THRESHOLD;
}

/**
 * Проверка предусловий перехода в указанный статус.
 * Бросает { status: 422 } с понятным сообщением, если условия не выполнены.
 */
export async function assertPreconditions(db: Db, order: { id: string; totalAmount: unknown; paidAmount: unknown }, nextStatus: string): Promise<void> {
  switch (nextStatus) {
    case 'PREPAYMENT': {
      if (!(await hasFinalCalculation(db, order.id))) {
        throw { status: 422, message: 'Переход в PREPAYMENT: требуется утверждённый расчёт (FINAL)' };
      }
      if (!(await hasSignedContract(db, order.id))) {
        throw { status: 422, message: 'Переход в PREPAYMENT: требуется подписанный договор' };
      }
      return;
    }
    case 'PRODUCTION_PREP':
    case 'PRODUCTION_ACCEPTED':
    case 'MANUFACTURING': {
      if (!(await hasSignedContract(db, order.id))) {
        throw { status: 422, message: `Переход в ${nextStatus}: требуется подписанный договор` };
      }
      if (!isPrepaymentSatisfied(order)) {
        throw { status: 422, message: `Переход в ${nextStatus}: требуется предоплата не менее 50% от суммы заказа` };
      }
      if (nextStatus !== 'PRODUCTION_PREP') {
        const job = await db.productionJob.findFirst({ where: { orderId: order.id } });
        if (!job) {
          throw { status: 422, message: `Переход в ${nextStatus}: не создано производственное задание` };
        }
      }
      return;
    }
    case 'DELIVERY': {
      const job = await db.productionJob.findFirst({
        where: { orderId: order.id, status: { in: ['READY', 'SHIPPED'] } },
      });
      if (!job) {
        throw { status: 422, message: 'Переход в DELIVERY: производство не завершено (нет задания READY/SHIPPED)' };
      }
      return;
    }
    case 'INSTALLATION': {
      const delivered = await db.delivery.findFirst({ where: { orderId: order.id, status: 'DELIVERED' } });
      if (!delivered) {
        throw { status: 422, message: 'Переход в INSTALLATION: доставка не завершена' };
      }
      return;
    }
    case 'ACCEPTANCE': {
      const installed = await db.installation.findFirst({ where: { orderId: order.id, status: 'COMPLETED' } });
      if (!installed) {
        throw { status: 422, message: 'Переход в ACCEPTANCE: монтаж не завершён' };
      }
      return;
    }
    default:
      return;
  }
}

export interface TransitionOptions {
  /** Разрешить переход назад (только для OWNER, явная ручная коррекция) */
  allowBackward?: boolean;
  /** Пропустить проверку предусловий (например, отмена заказа) */
  skipPreconditions?: boolean;
  /**
   * Бизнес-события (оплата, подписание, отгрузка): если заказ уже
   * дальше по flow — тихо вернуть его без ошибки и без отката.
   */
  silentIfBehind?: boolean;
}

/**
 * Валидация и применение перехода. Возвращает обновлённый заказ.
 */
export async function transitionOrder(db: Db, orderId: string, nextStatus: string, options: TransitionOptions = {}): Promise<unknown> {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) throw { status: 404, message: 'Заказ не найден' };

  // CANCELLED — терминальный статус вне flow.
  if (nextStatus === 'CANCELLED') {
    throw { status: 422, message: 'Отмена заказа выполняется через DELETE /orders/:id, а не сменой статуса' };
  }
  if (order.status === 'CANCELLED' && !options.allowBackward) {
    throw { status: 422, message: 'Заказ отменён. Восстановление — только ручной коррекцией владельца (OWNER).' };
  }

  const fromIdx = statusIndex(order.status);
  const toIdx = statusIndex(nextStatus);
  if (toIdx < 0) throw { status: 400, message: `Неизвестный статус: ${nextStatus}` };

  if (toIdx === fromIdx) return order; // идемпотентность

  if (toIdx < fromIdx && !options.allowBackward) {
    if (options.silentIfBehind) return order;
    throw {
      status: 422,
      message: `Переход назад запрещён: ${order.status} → ${nextStatus}. Используйте ручную коррекцию (OWNER).`,
    };
  }

  if (!options.skipPreconditions && toIdx > fromIdx) {
    await assertPreconditions(db, order, nextStatus);
  }

  const updated = await db.order.update({ where: { id: orderId }, data: { status: nextStatus } });
  // Этапы заказа всегда следуют за статусом — расхождение progress/status исключено
  await syncStagesToStatus(db, orderId, nextStatus);
  return updated;
}

/**
 * Синхронизация order_stages со статусом заказа:
 *  - этапы ДО текущего статуса помечаются выполненными (даты не перезаписываются);
 *  - этап текущего статуса получает actualStart, если ещё не начат.
 * Вызывается из transitionOrder и из всех мест, где статус двигается вперёд.
 */
export async function syncStagesToStatus(db: Db, orderId: string, status: string): Promise<void> {
  const idx = statusIndex(status);
  if (idx < 0) return;
  const now = new Date();
  // statusOrder 1-based: этапы с order <= idx — пройдены
  await db.orderStage.updateMany({
    where: { orderId, statusOrder: { lte: idx }, isCompleted: false },
    data: { isCompleted: true, actualEnd: now },
  });
  await db.orderStage.updateMany({
    where: { orderId, statusOrder: idx + 1, actualStart: null },
    data: { actualStart: now },
  });
}

/**
 * Единый пересчёт оплаты: поступления (COMPLETED, не REFUND) минус возвраты.
 * Обновляет paidAmount и, если заказ ждёт предоплату (CONTRACT/PREPAYMENT)
 * и порог 50% достигнут — продвигает статус ВПЕРЁД (никогда назад).
 */
export async function recalcPaidAmount(
  tx: {
    payment: { findMany: (args: any) => Promise<any[]> };
    order: { findUnique: (args: any) => Promise<any>; update: (args: any) => Promise<any> };
    orderStage?: { updateMany: (args: any) => Promise<any> };
  },
  orderId: string
): Promise<{ paid: number; receipts: number; refunds: number }> {
  const completed = await tx.payment.findMany({ where: { orderId, status: 'COMPLETED' } });
  const receipts = completed
    .filter((p) => p.type !== 'REFUND')
    .reduce((s, p) => s + Number(p.amount), 0);
  const refunds = completed
    .filter((p) => p.type === 'REFUND')
    .reduce((s, p) => s + Number(p.amount), 0);
  const paid = Math.max(0, Math.round((receipts - refunds) * 100) / 100);

  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order) throw { status: 404, message: 'Заказ не найден' };

  await tx.order.update({ where: { id: orderId }, data: { paidAmount: paid } });

  // Продвижение вперёд только из статусов ожидания оплаты
  const waitingStatuses = ['CONTRACT', 'PREPAYMENT'];
  if (
    waitingStatuses.includes(order.status) &&
    Number(order.totalAmount) > 0 &&
    paid >= Number(order.totalAmount) * PREPAYMENT_THRESHOLD
  ) {
    await tx.order.update({ where: { id: orderId }, data: { status: 'PRODUCTION_PREP' } });
    if (tx.orderStage) await syncStagesToStatus(tx as unknown as Db, orderId, 'PRODUCTION_PREP');
  }

  return { paid, receipts, refunds };
}
