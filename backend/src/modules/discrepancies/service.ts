import prisma from '../../config/prisma.js';

export const discrepancyService = {
  async listByJob(productionJobId: string) {
    return prisma.productionDiscrepancy.findMany({
      where: { productionJobId },
      orderBy: { createdAt: 'desc' },
    });
  },

  async listAll(query: { status?: string; type?: string }) {
    const where: Record<string, unknown> = {};
    if (query.status) where.status = query.status;
    if (query.type) where.type = query.type;
    return prisma.productionDiscrepancy.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        productionJob: {
          select: {
            id: true,
            order: { select: { id: true, number: true, client: { select: { firstName: true, lastName: true } } } },
          },
        },
      },
    });
  },

  async create(data: {
    productionJobId: string;
    type: string;
    reason?: string;
    description: string;
    partName?: string;
    partCount: number;
    photoUrl?: string;
    costImpact: number;
  }) {
    return prisma.productionDiscrepancy.create({
      data: {
        productionJobId: data.productionJobId,
        type: data.type as any,
        reason: (data.reason as any) || null,
        description: data.description,
        partName: data.partName || null,
        partCount: data.partCount,
        photoUrl: data.photoUrl || null,
        costImpact: data.costImpact,
        status: 'REPORTED',
      },
    });
  },

  async update(id: string, data: {
    reason?: string;
    status?: string;
    costImpact?: number;
    photoUrl?: string;
  }) {
    const d = await prisma.productionDiscrepancy.findUnique({ where: { id } });
    if (!d) throw { status: 404, message: 'Расхождение не найдено' };
    const updateData: Record<string, unknown> = {};
    if (data.reason) updateData.reason = data.reason;
    if (data.status) {
      updateData.status = data.status;
      if (data.status === 'RESOLVED' || data.status === 'REJECTED') {
        updateData.resolvedAt = new Date();
      }
    }
    if (data.costImpact !== undefined) updateData.costImpact = data.costImpact;
    if (data.photoUrl !== undefined) updateData.photoUrl = data.photoUrl;
    return prisma.productionDiscrepancy.update({ where: { id }, data: updateData });
  },

  /** Сводка по расхождениям задания */
  async getSummary(productionJobId: string) {
    const all = await prisma.productionDiscrepancy.findMany({ where: { productionJobId } });
    const byStatus: Record<string, number> = {};
    let totalCost = 0;
    for (const d of all) {
      byStatus[d.status] = (byStatus[d.status] || 0) + 1;
      totalCost += Number(d.costImpact);
    }
    return {
      total: all.length,
      byStatus,
      totalCostImpact: totalCost,
      resolved: all.filter((d) => d.status === 'RESOLVED').length,
    };
  },
};
