import prisma from '../../config/prisma.js';

export const costService = {
  async listByOrder(orderId: string) {
    return prisma.orderCost.findMany({ where: { orderId }, orderBy: { category: 'asc' } });
  },

  async create(data: { orderId: string; category: string; name: string; plannedCost: number; actualCost: number; notes?: string }) {
    const cost = await prisma.orderCost.create({
      data: {
        orderId: data.orderId,
        category: data.category,
        name: data.name,
        plannedCost: data.plannedCost,
        actualCost: data.actualCost,
        notes: data.notes || null,
      },
    });
    await this.recalcOrderCost(data.orderId);
    return cost;
  },

  async update(id: string, data: { plannedCost?: number; actualCost?: number; notes?: string }) {
    const cost = await prisma.orderCost.findUnique({ where: { id } });
    if (!cost) throw { status: 404, message: 'Статья себестоимости не найдена' };
    const updated = await prisma.orderCost.update({ where: { id }, data });
    await this.recalcOrderCost(cost.orderId);
    return updated;
  },

  async delete(id: string) {
    const cost = await prisma.orderCost.findUnique({ where: { id } });
    if (!cost) throw { status: 404, message: 'Статья себестоимости не найдена' };
    await prisma.orderCost.delete({ where: { id } });
    await this.recalcOrderCost(cost.orderId);
    return { deleted: true };
  },

  /** Пересчитать общую себестоимость заказа */
  async recalcOrderCost(orderId: string) {
    const costs = await prisma.orderCost.findMany({ where: { orderId } });
    const totalActual = costs.reduce((s, c) => s + Number(c.actualCost), 0);
    const totalPlanned = costs.reduce((s, c) => s + Number(c.plannedCost), 0);
    await prisma.order.update({
      where: { id: orderId },
      data: { costAmount: totalActual },
    });
    return { totalPlanned, totalActual };
  },

  /** Сводка по себестоимости: план vs факт */
  async getSummary(orderId: string) {
    const costs = await prisma.orderCost.findMany({ where: { orderId } });
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { totalAmount: true, paidAmount: true, costAmount: true },
    });

    const byCategory: Record<string, { planned: number; actual: number }> = {};
    let totalPlanned = 0;
    let totalActual = 0;

    for (const c of costs) {
      if (!byCategory[c.category]) byCategory[c.category] = { planned: 0, actual: 0 };
      byCategory[c.category].planned += Number(c.plannedCost);
      byCategory[c.category].actual += Number(c.actualCost);
      totalPlanned += Number(c.plannedCost);
      totalActual += Number(c.actualCost);
    }

    const price = Number(order?.totalAmount || 0);
    const profit = price - totalActual;
    const margin = price > 0 ? Math.round((profit / price) * 1000) / 10 : 0;

    return {
      byCategory,
      totalPlanned,
      totalActual,
      priceForClient: price,
      paid: Number(order?.paidAmount || 0),
      profit,
      margin,
      variance: totalActual - totalPlanned, // отклонение факт от плана
    };
  },
};
