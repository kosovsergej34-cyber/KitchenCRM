import prisma from '../../config/prisma.js';

export const productionService = {
  async listJobs(query: { page: number; pageSize: number; status?: string; partnerId?: string }) {
    const { page, pageSize, status, partnerId } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (partnerId) where.partnerId = partnerId;
    const [items, total] = await Promise.all([
      prisma.productionJob.findMany({
        where, skip, take: pageSize,
        orderBy: { deadline: 'asc' },
        include: {
          order: { select: { id: true, number: true, client: { select: { firstName: true, lastName: true } } } },
          partner: { select: { id: true, name: true } },
        },
      }),
      prisma.productionJob.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async getJob(id: string) {
    const j = await prisma.productionJob.findUnique({
      where: { id },
      include: { order: true, partner: true },
    });
    if (!j) throw { status: 404, message: 'Задание не найдено' };
    return j;
  },

  async createJob(data: { orderId: string; partnerId?: string; deadline: string; notes?: string }) {
    const order = await prisma.order.findUnique({ where: { id: data.orderId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return prisma.productionJob.create({
      data: {
        orderId: data.orderId,
        partnerId: data.partnerId || null,
        deadline: new Date(data.deadline),
        notes: data.notes || null,
        status: 'QUEUED',
      },
    });
  },

  async updateJobStatus(id: string, status: string) {
    const j = await prisma.productionJob.findUnique({ where: { id } });
    if (!j) throw { status: 404, message: 'Задание не найдено' };
    const now = new Date();
    const data: Record<string, unknown> = { status: status as any };
    if (status === 'IN_PROGRESS' && !j.startedAt) data.startedAt = now;
    if (status === 'SHIPPED' && !j.completedAt) {
      data.completedAt = now;
      // Переводим заказ в PRODUCTION → DELIVERY
      await prisma.order.update({ where: { id: j.orderId }, data: { status: 'DELIVERY' } });
    }
    return prisma.productionJob.update({ where: { id }, data });
  },

  // ── Партнёры ──
  async listPartners() {
    return prisma.productionPartner.findMany({ orderBy: { name: 'asc' } });
  },

  async createPartner(data: { name: string; contactPerson: string; phone: string; email?: string }) {
    return prisma.productionPartner.create({
      data: { ...data, email: data.email || null },
    });
  },

  async updatePartner(id: string, data: Record<string, unknown>) {
    return prisma.productionPartner.update({ where: { id }, data });
  },
};
