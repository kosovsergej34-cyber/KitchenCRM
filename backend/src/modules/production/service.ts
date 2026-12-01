import prisma from '../../config/prisma.js';
import { isPrepaymentSatisfied, statusIndex } from '../../services/orderTransitions.js';
import type { UserPayload } from '../../middleware/types.js';

/**
 * Скоуп подрядчика: пользователь с ролью PRODUCTION видит и меняет
 * только задания своего партнёра (production_partners.userId = user.id).
 */
async function partnerIdForUser(userId: string): Promise<string | null> {
  const partner = await prisma.productionPartner.findFirst({ where: { userId } });
  return partner?.id ?? null;
}

export const productionService = {
  async listJobs(query: { page: number; pageSize: number; status?: string; partnerId?: string; orderId?: string }, actor?: UserPayload) {
    const { page, pageSize, status, partnerId, orderId } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (partnerId) where.partnerId = partnerId;
    if (orderId) where.orderId = orderId;

    // PRODUCTION видит только задания своего партнёра
    if (actor?.role === 'PRODUCTION') {
      const ownPartnerId = await partnerIdForUser(actor.userId);
      if (!ownPartnerId) return { items: [], total: 0, page, pageSize };
      where.partnerId = ownPartnerId;
    }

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

  async getJob(id: string, actor?: UserPayload) {
    const j = await prisma.productionJob.findUnique({
      where: { id },
      include: { order: true, partner: true },
    });
    if (!j) throw { status: 404, message: 'Задание не найдено' };

    if (actor?.role === 'PRODUCTION') {
      const ownPartnerId = await partnerIdForUser(actor.userId);
      if (!ownPartnerId || j.partnerId !== ownPartnerId) {
        throw { status: 403, message: 'Нет доступа к заданию другого подрядчика' };
      }
    }
    return j;
  },

  async createJob(data: { orderId: string; partnerId?: string; deadline: string; notes?: string }) {
    const order = await prisma.order.findUnique({ where: { id: data.orderId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };

    // Предусловия запуска производства: подписанный договор + предоплата 50%
    const contract = await prisma.document.findFirst({
      where: { orderId: data.orderId, type: 'CONTRACT', status: 'SIGNED' },
    });
    if (!contract) {
      throw { status: 422, message: 'Нельзя создать производственное задание: договор не подписан' };
    }
    if (!isPrepaymentSatisfied(order)) {
      throw { status: 422, message: 'Нельзя создать производственное задание: предоплата менее 50% от суммы заказа' };
    }
    if (statusIndex(order.status) < statusIndex('CONTRACT')) {
      throw { status: 422, message: `Нельзя создать производственное задание: заказ в статусе ${order.status}` };
    }

    const job = await prisma.productionJob.create({
      data: {
        orderId: data.orderId,
        partnerId: data.partnerId || null,
        deadline: new Date(data.deadline),
        notes: data.notes || null,
        status: 'QUEUED',
      },
    });
    const { automationService } = await import('../automations/service.js');
    await automationService.triggerEvent('PRODUCTION_SENT', data.orderId).catch(() => undefined);
    return job;
  },

  async updateJobStatus(id: string, status: string, actor?: UserPayload) {
    const j = await prisma.productionJob.findUnique({ where: { id } });
    if (!j) throw { status: 404, message: 'Задание не найдено' };

    if (actor?.role === 'PRODUCTION') {
      const ownPartnerId = await partnerIdForUser(actor.userId);
      if (!ownPartnerId || j.partnerId !== ownPartnerId) {
        throw { status: 403, message: 'Нет доступа к заданию другого подрядчика' };
      }
    }

    const now = new Date();
    return prisma.$transaction(async (tx) => {
      const data: Record<string, unknown> = { status: status as any };
      if (status === 'IN_PROGRESS' && !j.startedAt) data.startedAt = now;
      if (status === 'SHIPPED' && !j.completedAt) {
        data.completedAt = now;
      }
      const updated = await tx.productionJob.update({ where: { id }, data });

      // Отгрузка переводит заказ в DELIVERY вперёд по flow (без откатов)
      if (status === 'SHIPPED') {
        const order = await tx.order.findUnique({ where: { id: j.orderId } });
        if (order && statusIndex(order.status) < statusIndex('DELIVERY')) {
          await tx.order.update({ where: { id: j.orderId }, data: { status: 'DELIVERY' } });
        }
      }
      return updated;
    });
  },

  // ── Партнёры ──
  async listPartners() {
    return prisma.productionPartner.findMany({ orderBy: { name: 'asc' } });
  },

  async createPartner(data: { name: string; contactPerson: string; phone: string; email?: string; userId?: string }) {
    return prisma.productionPartner.create({
      data: { ...data, email: data.email || null, userId: data.userId || null },
    });
  },

  async updatePartner(id: string, data: Record<string, unknown>) {
    return prisma.productionPartner.update({ where: { id }, data });
  },
};
