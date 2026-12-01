import prisma from '../../config/prisma.js';

export const taxService = {
  async list(query: { orderId?: string; status?: string }) {
    const where: Record<string, unknown> = {};
    if (query.orderId) where.orderId = query.orderId;
    if (query.status) where.status = query.status;
    return prisma.taxReceipt.findMany({
      where,
      orderBy: { receivedAt: 'desc' },
      include: { order: { select: { id: true, number: true } } },
    });
  },

  async create(data: { orderId?: string; amount: number; receivedAt: string; serviceName: string }) {
    return prisma.taxReceipt.create({
      data: {
        orderId: data.orderId || null,
        amount: data.amount,
        receivedAt: new Date(data.receivedAt),
        serviceName: data.serviceName,
        status: 'NOT_FORMED',
      },
    });
  },

  async update(id: string, data: { status?: string; receiptNumber?: string; receiptUrl?: string; sentToClientAt?: string }) {
    const r = await prisma.taxReceipt.findUnique({ where: { id } });
    if (!r) throw { status: 404, message: 'Чек не найден' };
    const updateData: Record<string, unknown> = {};
    if (data.status) updateData.status = data.status as any;
    if (data.receiptNumber !== undefined) updateData.receiptNumber = data.receiptNumber;
    if (data.receiptUrl !== undefined) updateData.receiptUrl = data.receiptUrl;
    if (data.sentToClientAt) updateData.sentToClientAt = new Date(data.sentToClientAt);
    else if (data.status === 'SENT_TO_CLIENT') updateData.sentToClientAt = new Date();
    return prisma.taxReceipt.update({ where: { id }, data: updateData });
  },

  /** Сводка по налогам за период */
  async summary(from?: string, to?: string) {
    const dateFilter: Record<string, Date> = {};
    if (from) dateFilter.gte = new Date(from);
    if (to) dateFilter.lte = new Date(to);
    const where = Object.keys(dateFilter).length ? { receivedAt: dateFilter } : {};
    const [receipts, totalAgg] = await Promise.all([
      prisma.taxReceipt.findMany({ where, select: { status: true, amount: true } }),
      prisma.taxReceipt.aggregate({ _sum: { amount: true }, where }),
    ]);
    const byStatus: Record<string, number> = {};
    let totalAmount = 0;
    for (const r of receipts) {
      byStatus[r.status] = (byStatus[r.status] || 0) + 1;
      totalAmount += Number(r.amount);
    }
    return {
      total: receipts.length,
      totalAmount,
      byStatus,
      formed: (byStatus['FORMED'] || 0) + (byStatus['SENT_TO_CLIENT'] || 0),
      notFormed: byStatus['NOT_FORMED'] || 0,
    };
  },
};
