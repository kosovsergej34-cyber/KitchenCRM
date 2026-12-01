import prisma from '../../config/prisma.js';

export const auditService = {
  async log(data: {
    orderId?: string;
    userId?: string;
    action: string;
    entity: string;
    entityId?: string;
    description: string;
    oldValue?: string;
    newValue?: string;
    ipAddress?: string;
  }) {
    return prisma.auditLog.create({
      data: {
        orderId: data.orderId || null,
        userId: data.userId || null,
        action: data.action as any,
        entity: data.entity,
        entityId: data.entityId || null,
        description: data.description,
        oldValue: data.oldValue || null,
        newValue: data.newValue || null,
        ipAddress: data.ipAddress || null,
      },
    });
  },

  async listByOrder(orderId: string) {
    return prisma.auditLog.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  },

  async listAll(query: { page?: number; pageSize?: number; entity?: string; action?: string }) {
    const page = query.page || 1;
    const pageSize = query.pageSize || 50;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (query.entity) where.entity = query.entity;
    if (query.action) where.action = query.action;
    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({ where, skip, take: pageSize, orderBy: { createdAt: 'desc' } }),
      prisma.auditLog.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },
};
