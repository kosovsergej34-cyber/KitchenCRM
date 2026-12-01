import prisma from '../../config/prisma.js';
import { addMonths } from '../../utils/helpers.js';

export const warrantyService = {
  async list(query: { page: number; pageSize: number; status?: string; orderId?: string }) {
    const { page, pageSize, status, orderId } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (orderId) where.orderId = orderId;
    const [items, total] = await Promise.all([
      prisma.warranty.findMany({
        where, skip, take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: { order: { select: { id: true, number: true, client: { select: { firstName: true, lastName: true, phone: true } } } } },
      }),
      prisma.warranty.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async getById(id: string) {
    const w = await prisma.warranty.findUnique({
      where: { id },
      include: { order: true, claims: { orderBy: { createdAt: 'desc' } } },
    });
    if (!w) throw { status: 404, message: 'Гарантия не найдена' };
    return w;
  },

  async create(data: { orderId: string; startDate: string; durationMonths: number }) {
    const order = await prisma.order.findUnique({ where: { id: data.orderId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    const start = new Date(data.startDate);
    const end = addMonths(start, data.durationMonths);
    const warranty = await prisma.warranty.create({
      data: {
        orderId: data.orderId,
        startDate: start,
        durationMonths: data.durationMonths,
        endDate: end,
        status: 'ACTIVE',
      },
    });
    // Переводим заказ в WARRANTY
    await prisma.order.update({ where: { id: data.orderId }, data: { status: 'WARRANTY' } });
    return warranty;
  },

  async createClaim(warrantyId: string, description: string) {
    const w = await prisma.warranty.findUnique({ where: { id: warrantyId } });
    if (!w) throw { status: 404, message: 'Гарантия не найдена' };
    if (w.status !== 'ACTIVE') throw { status: 400, message: 'Гарантия не активна' };
    if (w.endDate < new Date()) {
      await prisma.warranty.update({ where: { id: warrantyId }, data: { status: 'EXPIRED' } });
      throw { status: 400, message: 'Срок гарантии истёк' };
    }
    return prisma.warrantyClaim.create({
      data: { warrantyId, description, status: 'SUBMITTED' },
    });
  },

  async updateClaim(claimId: string, status: string) {
    const claim = await prisma.warrantyClaim.findUnique({ where: { id: claimId } });
    if (!claim) throw { status: 404, message: 'Обращение не найдено' };
    const data: Record<string, unknown> = { status: status as any };
    if (status === 'RESOLVED' || status === 'REJECTED') {
      data.resolvedAt = new Date();
    }
    return prisma.warrantyClaim.update({ where: { id: claimId }, data });
  },
};
