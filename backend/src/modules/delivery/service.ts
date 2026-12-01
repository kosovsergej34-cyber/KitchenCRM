import prisma from '../../config/prisma.js';
import { statusIndex } from '../../services/orderTransitions.js';
import type { UserPayload } from '../../middleware/types.js';

export const deliveryService = {
  // ── Доставка ──
  async listDeliveries(query: { page: number; pageSize: number; status?: string; orderId?: string }) {
    const { page, pageSize, status, orderId } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (orderId) where.orderId = orderId;
    const [items, total] = await Promise.all([
      prisma.delivery.findMany({
        where, skip, take: pageSize,
        orderBy: { scheduledAt: 'asc' },
        include: { order: { select: { id: true, number: true, client: { select: { firstName: true, lastName: true, phone: true } } } } },
      }),
      prisma.delivery.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async createDelivery(data: { orderId: string; address: string; scheduledAt: string; driverName?: string; vehiclePlate?: string }) {
    const order = await prisma.order.findUnique({ where: { id: data.orderId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return prisma.delivery.create({
      data: {
        orderId: data.orderId,
        address: data.address,
        scheduledAt: new Date(data.scheduledAt),
        driverName: data.driverName || null,
        vehiclePlate: data.vehiclePlate || null,
        status: 'PLANNED',
      },
    });
  },

  async updateDeliveryStatus(id: string, status: string) {
    const d = await prisma.delivery.findUnique({ where: { id } });
    if (!d) throw { status: 404, message: 'Доставка не найдена' };
    return prisma.$transaction(async (tx) => {
      const data: Record<string, unknown> = { status: status as any };
      if (status === 'DELIVERED') {
        data.completedAt = new Date();
        // Статус заказа — только вперёд
        const order = await tx.order.findUnique({ where: { id: d.orderId } });
        if (order && statusIndex(order.status) < statusIndex('INSTALLATION')) {
          await tx.order.update({ where: { id: d.orderId }, data: { status: 'INSTALLATION' } });
        }
      }
      return tx.delivery.update({ where: { id }, data });
    });
  },

  // ── Монтаж ──
  async listInstallations(query: { page: number; pageSize: number; status?: string; orderId?: string }, actor?: UserPayload) {
    const { page, pageSize, status, orderId } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (orderId) where.orderId = orderId;
    // Монтажник видит только свои монтажи
    if (actor?.role === 'INSTALLER') where.teamLeadId = actor.userId;
    const [items, total] = await Promise.all([
      prisma.installation.findMany({
        where, skip, take: pageSize,
        orderBy: { scheduledAt: 'asc' },
        include: {
          order: { select: { id: true, number: true, client: { select: { firstName: true, lastName: true, phone: true } } } },
          teamLead: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      prisma.installation.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async createInstallation(data: { orderId: string; teamLeadId: string; address: string; scheduledAt: string }) {
    const order = await prisma.order.findUnique({ where: { id: data.orderId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    const user = await prisma.user.findUnique({ where: { id: data.teamLeadId } });
    if (!user) throw { status: 404, message: 'Бригадир не найден' };
    return prisma.installation.create({
      data: {
        orderId: data.orderId,
        teamLeadId: data.teamLeadId,
        address: data.address,
        scheduledAt: new Date(data.scheduledAt),
        status: 'PLANNED',
      },
    });
  },

  async updateInstallationStatus(id: string, status: string, notes?: string, actor?: UserPayload) {
    const inst = await prisma.installation.findUnique({ where: { id } });
    if (!inst) throw { status: 404, message: 'Монтаж не найден' };
    // Монтажник меняет только свои монтажи
    if (actor?.role === 'INSTALLER' && inst.teamLeadId !== actor.userId) {
      throw { status: 403, message: 'Нет доступа к чужому монтажу' };
    }
    return prisma.$transaction(async (tx) => {
      const data: Record<string, unknown> = { status: status as any };
      if (notes) data.notes = notes;
      if (status === 'COMPLETED') {
        data.completedAt = new Date();
        // Статус заказа — только вперёд
        const order = await tx.order.findUnique({ where: { id: inst.orderId } });
        if (order && statusIndex(order.status) < statusIndex('ACCEPTANCE')) {
          await tx.order.update({ where: { id: inst.orderId }, data: { status: 'ACCEPTANCE' } });
        }
      }
      return tx.installation.update({ where: { id }, data });
    }).then(async (updated) => {
      if (status === 'COMPLETED') {
        const { automationService } = await import('../../modules/automations/service.js');
        await automationService.triggerEvent('INSTALLATION_DONE', inst.orderId).catch(() => undefined);
      }
      return updated;
    });
  },
};
