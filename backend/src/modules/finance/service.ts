import prisma from '../../config/prisma.js';
import { generateDocNumber } from '../../utils/helpers.js';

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

    // Транзакционная обработка: обновление платежа + пересчёт paidAmount + смена статуса заказа
    return prisma.$transaction(async (tx) => {
      const updated = await tx.payment.update({ where: { id }, data: updateData });

      // Пересчёт paidAmount при любом изменении статуса (COMPLETED или FAILED)
      if (data.status) {
        const payments = await tx.payment.findMany({ where: { orderId: p.orderId, status: 'COMPLETED', type: { not: 'REFUND' } } });
        const refunds = await tx.payment.findMany({ where: { orderId: p.orderId, status: 'COMPLETED', type: 'REFUND' } });
        const paid = payments.reduce((s, pm) => s + Number(pm.amount), 0) - refunds.reduce((s, pm) => s + Number(pm.amount), 0);
        await tx.order.update({ where: { id: p.orderId }, data: { paidAmount: Math.max(0, paid) } });

        // Проверка предоплаты 50% для запуска производства
        if (data.status === 'COMPLETED') {
          const order = await tx.order.findUnique({ where: { id: p.orderId } });
          if (order && Number(order.totalAmount) > 0 && paid >= Number(order.totalAmount) * 0.5) {
            await tx.order.update({ where: { id: p.orderId }, data: { status: 'CONTRACT' } });
          }
        }
      }

      return updated;
    });
  },

  async recalcPaidAmount(orderId: string) {
    return prisma.$transaction(async (tx) => {
      const payments = await tx.payment.findMany({ where: { orderId, status: 'COMPLETED', type: { not: 'REFUND' } } });
      const refunds = await tx.payment.findMany({ where: { orderId, status: 'COMPLETED', type: 'REFUND' } });
      const paid = payments.reduce((s, p) => s + Number(p.amount), 0) - refunds.reduce((s, p) => s + Number(p.amount), 0);
      await tx.order.update({ where: { id: orderId }, data: { paidAmount: Math.max(0, paid) } });
    });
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
    const yearStart = new Date(new Date().getFullYear(), 0, 1);
    const seq = await prisma.invoice.count({ where: { createdAt: { gte: yearStart } } });
    const number = generateDocNumber('INV', seq + 1);
    return prisma.invoice.create({
      data: {
        orderId: data.orderId,
        number,
        amount: data.amount,
        dueDate: new Date(data.dueDate),
        status: 'ISSUED',
      },
    });
  },

  // ── Сводка ──
  async summary(from?: string, to?: string) {
    const dateFilter: Record<string, unknown> = {};
    if (from) dateFilter.gte = new Date(from);
    if (to) dateFilter.lte = new Date(to);
    const payWhere = { status: 'COMPLETED' as const, ...(Object.keys(dateFilter).length ? { paidAt: dateFilter } : {}) };
    const orderWhere = { ...(Object.keys(dateFilter).length ? { createdAt: dateFilter } : {}) };

    const [payments, orders, pendingOrders] = await Promise.all([
      prisma.payment.aggregate({ _sum: { amount: true }, where: payWhere }),
      prisma.order.aggregate({ _sum: { totalAmount: true }, _count: true, where: orderWhere }),
      prisma.order.findMany({
        where: { status: { notIn: ['CLOSING', 'ACCEPTANCE', 'WARRANTY'] } },
        select: { totalAmount: true, paidAmount: true },
      }),
    ]);
    const debtors = pendingOrders.reduce(
      (sum, o) => sum + Math.max(0, Number(o.totalAmount) - Number(o.paidAmount)),
      0
    );
    return {
      totalPayments: payments._sum?.amount || 0,
      totalOrdersAmount: orders._sum?.totalAmount || 0,
      ordersCount: orders._count,
      debtorsAmount: Math.round(debtors * 100) / 100,
    };
  },
};
