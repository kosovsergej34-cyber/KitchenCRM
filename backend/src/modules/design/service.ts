import prisma from '../../config/prisma.js';
import { transitionOrder } from '../../services/orderTransitions.js';

export const designService = {
  async list(query: { page: number; pageSize: number; orderId?: string; status?: string; designerId?: string }) {
    const { page, pageSize, orderId, status, designerId } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (orderId) where.orderId = orderId;
    if (status) where.status = status;
    if (designerId) where.designerId = designerId;
    const [items, total] = await Promise.all([
      prisma.designProject.findMany({
        where, skip, take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          order: { select: { id: true, number: true } },
          designer: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      prisma.designProject.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async getById(id: string) {
    const d = await prisma.designProject.findUnique({
      where: { id },
      include: { order: true, designer: { select: { id: true, firstName: true, lastName: true } } },
    });
    if (!d) throw { status: 404, message: 'Проект не найден' };
    return d;
  },

  async create(data: { orderId: string; designerId: string; layoutData?: Record<string, unknown> }) {
    const order = await prisma.order.findUnique({ where: { id: data.orderId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    const designer = await prisma.user.findUnique({ where: { id: data.designerId } });
    if (!designer) throw { status: 404, message: 'Дизайнер не найден' };
    // Считаем версию
    const versionCount = await prisma.designProject.count({ where: { orderId: data.orderId } });
    return prisma.designProject.create({
      data: {
        orderId: data.orderId,
        designerId: data.designerId,
        version: versionCount + 1,
        status: 'DRAFT',
        layoutData: (data.layoutData as any) ?? undefined,
      },
    });
  },

  async createVersion(id: string, layoutData?: Record<string, unknown>) {
    const d = await prisma.designProject.findUnique({ where: { id } });
    if (!d) throw { status: 404, message: 'Проект не найден' };
    const versionCount = await prisma.designProject.count({ where: { orderId: d.orderId } });
    return prisma.designProject.create({
      data: {
        orderId: d.orderId,
        designerId: d.designerId,
        version: versionCount + 1,
        status: 'DRAFT',
        layoutData: (layoutData || d.layoutData) as any,
      },
    });
  },

  async updateStatus(id: string, status: string) {
    const d = await prisma.designProject.findUnique({ where: { id } });
    if (!d) throw { status: 404, message: 'Проект не найден' };
    // Утверждение проекта двигает заказ через state machine:
    // только вперёд, этапы синхронно; откатов из поздних статусов нет.
    return prisma.$transaction(async (tx) => {
      if (status === 'APPROVED') {
        await transitionOrder(tx, d.orderId, 'DESIGN_REVIEW', { skipPreconditions: true, silentIfBehind: true });
      }
      return tx.designProject.update({ where: { id }, data: { status: status as any } });
    });
  },

  async setFileUrl(id: string, fileUrl: string) {
    const d = await prisma.designProject.findUnique({ where: { id } });
    if (!d) throw { status: 404, message: 'Проект не найден' };
    return prisma.designProject.update({ where: { id }, data: { fileUrl } });
  },
};
