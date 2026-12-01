import prisma from '../../config/prisma.js';
import { generateDocNumber } from '../../utils/helpers.js';
import { nextSequence, yearScope } from '../../utils/counters.js';
import { recalcPaidAmount } from '../../services/orderTransitions.js';

export const financeService = {
  async listPayments(query: { page: number; pageSize: number; orderId?: string; status?: string; from?: string; to?: string }) {
    const { page, pageSize, orderId, status, from, to } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (orderId) where.orderId = orderId;
    if (status) where.status = status;
    if (from || to) {
      where.paidAt = {};
      if (from) (where.paidAt as any).gte = new Date(from);
      if (to) (where.paidAt as any).lte = new Date(to);
    }
    const [items, total] = await Promise.all([
      prisma.payment.findMany({
        where, skip, take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: { order: { select: { id: true, number: true, client: { select: { firstName: true, lastName: true } } } } },
      }),
      prisma.payment.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async createPayment(data: { orderId: string; amount: number; type: string; method: string; paidAt?: string }) {
    const order = await prisma.order.findUnique({ where: { id: data.orderId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    const payment = await prisma.payment.create({
      data: {
        orderId: data.orderId,
        amount: data.amount,
        type: data.type as any,
        method: data.method as any,
        status: 'PENDING',
        paidAt: data.paidAt ? new Date(data.paidAt) : null,
      },
    });
    return payment;
  },

  async updatePayment(id: string, data: { status?: string; paidAt?: string }) {
    const p = await prisma.payment.findUnique({ where: { id } });
    if (!p) throw { status: 404, message: 'Платёж не найден' };
    const updateData: Record<string, unknown> = {};
    if (data.status) updateData.status = data.status;
    if (data.paidAt) updateData.paidAt = new Date(data.paidAt);

    // Транзакционная обработка: обновление платежа + единый пересчёт оплаты.
    // recalcPaidAmount считает net (поступления − возвраты) и продвигает
    // статус только ВПЕРЁД из CONTRACT/PREPAYMENT — без откатов.
    const becameCompleted = data.status === 'COMPLETED' && p.status !== 'COMPLETED' && p.type !== 'REFUND';
    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.payment.update({ where: { id }, data: updateData });
      if (data.status) {
        await recalcPaidAmount(tx, p.orderId);
      }
      return u;
    });

    // Бизнес-операция порождает событие автоматизации
    if (becameCompleted) {
      const { automationService } = await import('../automations/service.js');
      await automationService.triggerEvent('PREPAYMENT_RECEIVED', p.orderId).catch(() => {
        /* сбой автоматизации не должен ломать платёж */
      });
    }
    return updated;
  },

  async recalcPaidAmount(orderId: string) {
    return prisma.$transaction(async (tx) => recalcPaidAmount(tx, orderId));
  },

  // ── Счета ──
  async listInvoices(query: { page: number; pageSize: number; orderId?: string; status?: string }) {
    const { page, pageSize, orderId, status } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (orderId) where.orderId = orderId;
    if (status) where.status = status;
    const [items, total] = await Promise.all([
      prisma.invoice.findMany({ where, skip, take: pageSize, orderBy: { createdAt: 'desc' } }),
      prisma.invoice.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async createInvoice(data: { orderId: string; amount: number; dueDate: string }) {
    const order = await prisma.order.findUnique({ where: { id: data.orderId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    // Атомарный счётчик вместо count()+1 — параллельные запросы получают разные номера
    return prisma.$transaction(async (tx) => {
      const seq = await nextSequence(tx, yearScope('INV'));
      const number = generateDocNumber('INV', seq);
      return tx.invoice.create({
        data: {
          orderId: data.orderId,
          number,
          amount: data.amount,
          dueDate: new Date(data.dueDate),
          status: 'ISSUED',
        },
      });
    });
  },

  // ── Сводка ──
  async summary(from?: string, to?: string) {
    const dateFilter: Record<string, unknown> = {};
    if (from) dateFilter.gte = new Date(from);
    if (to) dateFilter.lte = new Date(to);
    const payWhere = { status: 'COMPLETED' as const, ...(Object.keys(dateFilter).length ? { paidAt: dateFilter } : {}) };
    const orderWhere = { ...(Object.keys(dateFilter).length ? { createdAt: dateFilter } : {}) };

    const [receipts, refunds, paymentsCount, orders, pendingOrders, cancelledOrders] = await Promise.all([
      prisma.payment.aggregate({ _sum: { amount: true }, where: { ...payWhere, type: { not: 'REFUND' } } }),
      prisma.payment.aggregate({ _sum: { amount: true }, where: { ...payWhere, type: 'REFUND' } }),
      prisma.payment.count({ where: payWhere }),
      prisma.order.aggregate({ _sum: { totalAmount: true }, _count: true, where: orderWhere }),
      prisma.order.findMany({
        where: { status: { notIn: ['CLOSING', 'ACCEPTANCE', 'WARRANTY', 'CANCELLED'] } },
        select: { totalAmount: true, paidAmount: true },
      }),
      // Отменённые заказы с ненулевой оплатой: предмет возврата или удержания,
      // отдельная строка — не растворяются ни в дебиторке, ни в закрытых
      prisma.order.findMany({
        where: { status: 'CANCELLED' },
        select: { paidAmount: true },
      }),
    ]);
    const debtors = pendingOrders.reduce(
      (sum, o) => sum + Math.max(0, Number(o.totalAmount) - Number(o.paidAmount)),
      0
    );
    const totalReceipts = Number(receipts._sum?.amount || 0);
    const totalRefunds = Number(refunds._sum?.amount || 0);
    const cancelledHeld = cancelledOrders.reduce((sum, o) => sum + Number(o.paidAmount), 0);
    return {
      // Поступления, возвраты и net-итог — раздельно
      totalReceipts,
      totalRefunds,
      // Отменённые: количество и оплаченные по ним суммы (возврат/удержание)
      cancelledCount: cancelledOrders.length,
      cancelledHeldAmount: Math.round(cancelledHeld * 100) / 100,
      totalPayments: Math.round((totalReceipts - totalRefunds) * 100) / 100,
      paymentsCount,
      totalOrdersAmount: orders._sum?.totalAmount || 0,
      ordersCount: orders._count,
      debtorsAmount: Math.round(debtors * 100) / 100,
    };
  },
};
