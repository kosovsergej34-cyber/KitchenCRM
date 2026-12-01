import prisma from '../../config/prisma.js';

export const analyticsService = {
  async sales(from?: string, to?: string) {
    const dateFilter = this.buildDateFilter(from, to);
    const [orders, statusCounts, totalAgg] = await Promise.all([
      prisma.order.findMany({
        where: { createdAt: dateFilter },
        select: { id: true, number: true, status: true, totalAmount: true, createdAt: true, manager: { select: { firstName: true, lastName: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.order.groupBy({
        by: ['status'],
        where: { createdAt: dateFilter },
        _count: true,
      }),
      prisma.order.aggregate({
        where: { createdAt: dateFilter },
        _sum: { totalAmount: true },
        _count: true,
      }),
    ]);
    const totalSum = Number(totalAgg._sum.totalAmount || 0);
    const avg = totalAgg._count > 0 ? totalSum / totalAgg._count : 0;
    return {
      ordersCount: totalAgg._count,
      totalAmount: totalSum,
      averageCheck: Math.round(avg * 100) / 100,
      byStatus: statusCounts.map((s) => ({ status: s.status, count: s._count })),
      recent: orders.slice(0, 10),
    };
  },

  async finance(from?: string, to?: string) {
    const dateFilter = this.buildDateFilter(from, to);
    const [paymentsAgg, paymentsByType, pendingOrders] = await Promise.all([
      prisma.payment.aggregate({
        where: { status: 'COMPLETED', paidAt: dateFilter },
        _sum: { amount: true },
        _count: true,
      }),
      prisma.payment.groupBy({
        by: ['type'],
        where: { status: 'COMPLETED', paidAt: dateFilter },
        _sum: { amount: true },
      }),
      prisma.order.findMany({
        where: { status: { notIn: ['CLOSING', 'WARRANTY'] } },
        select: { totalAmount: true, paidAmount: true },
      }),
    ]);
    const debtors = pendingOrders.reduce(
      (s, o) => s + Math.max(0, Number(o.totalAmount) - Number(o.paidAmount)), 0
    );
    return {
      totalPayments: Number(paymentsAgg._sum.amount || 0),
      paymentsCount: paymentsAgg._count,
      byType: paymentsByType.map((p) => ({ type: p.type, amount: Number(p._sum.amount || 0) })),
      debtorsAmount: Math.round(debtors * 100) / 100,
    };
  },

  async production() {
    const [jobsByStatus, avgDuration, partnerLoad] = await Promise.all([
      prisma.productionJob.groupBy({ by: ['status'], _count: true }),
      prisma.productionJob.findMany({
        where: { completedAt: { not: null }, startedAt: { not: null } },
        select: { startedAt: true, completedAt: true },
      }),
      prisma.productionPartner.findMany({
        select: { id: true, name: true, _count: { select: { jobs: true } } },
      }),
    ]);
    const durations = avgDuration
      .map((j) => (j.completedAt!.getTime() - j.startedAt!.getTime()) / (1000 * 60 * 60 * 24))
      .filter((d) => d >= 0);
    const avgDays = durations.length > 0 ? durations.reduce((s, d) => s + d, 0) / durations.length : 0;
    return {
      byStatus: jobsByStatus.map((s) => ({ status: s.status, count: s._count })),
      avgDurationDays: Math.round(avgDays * 10) / 10,
      partnerLoad: partnerLoad.map((p) => ({ name: p.name, jobs: p._count.jobs })),
    };
  },

  async clients(from?: string, to?: string) {
    const dateFilter = this.buildDateFilter(from, to);
    const [newClients, bySource, repeatClients] = await Promise.all([
      prisma.client.count({ where: { createdAt: dateFilter } }),
      prisma.client.groupBy({
        by: ['source'],
        where: { createdAt: dateFilter },
        _count: true,
      }),
      prisma.client.findMany({
        where: { createdAt: dateFilter },
        select: { id: true, _count: { select: { orders: true } } },
      }),
    ]);
    const repeat = repeatClients.filter((c) => c._count.orders > 1).length;
    return {
      newClients,
      bySource: bySource.map((s) => ({ source: s.source, count: s._count })),
      repeatClients: repeat,
      conversionRate: newClients > 0 ? Math.round((repeat / newClients) * 1000) / 10 : 0,
    };
  },

  async dashboard(from?: string, to?: string) {
    const [sales, finance, production, clients] = await Promise.all([
      this.sales(from, to),
      this.finance(from, to),
      this.production(),
      this.clients(from, to),
    ]);
    return { sales, finance, production, clients };
  },

  buildDateFilter(from?: string, to?: string): Record<string, Date> {
    const filter: Record<string, Date> = {};
    if (from) filter.gte = new Date(from);
    if (to) filter.lte = new Date(to);
    return filter;
  },
};
