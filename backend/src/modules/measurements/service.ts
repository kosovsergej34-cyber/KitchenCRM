import prisma from '../../config/prisma.js';
import { statusIndex } from '../../services/orderTransitions.js';
import type { UserPayload } from '../../middleware/types.js';

/** MEASURER работает только со своими замерами */
function assertMeasurerOwnership(m: { measurerId: string | null }, actor?: UserPayload) {
  if (actor?.role === 'MEASURER' && m.measurerId !== actor.userId) {
    throw { status: 403, message: 'Нет доступа к чужому замеру' };
  }
}

export const measurementService = {
  async list(query: { page: number; pageSize: number; status?: string; measurerId?: string; orderId?: string; from?: string; to?: string }, actor?: UserPayload) {
    const { page, pageSize, status, measurerId, orderId, from, to } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (measurerId) where.measurerId = measurerId;
    if (orderId) where.orderId = orderId;
    // Замерщик видит только назначенные ему замеры
    if (actor?.role === 'MEASURER') where.measurerId = actor.userId;
    if (from || to) {
      where.scheduledAt = {};
      if (from) (where.scheduledAt as any).gte = new Date(from);
      if (to) (where.scheduledAt as any).lte = new Date(to);
    }
    const [items, total] = await Promise.all([
      prisma.measurement.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { scheduledAt: 'asc' },
        include: {
          order: { select: { id: true, number: true, client: { select: { firstName: true, lastName: true, phone: true } } } },
          measurer: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      prisma.measurement.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async getById(id: string, actor?: UserPayload) {
    const m = await prisma.measurement.findUnique({
      where: { id },
      include: { rooms: true, order: true, measurer: { select: { id: true, firstName: true, lastName: true } } },
    });
    if (!m) throw { status: 404, message: 'Замер не найден' };
    assertMeasurerOwnership(m, actor);
    return m;
  },

  async create(data: { orderId: string; measurerId: string; scheduledAt: string; address: string; notes?: string }) {
    const order = await prisma.order.findUnique({ where: { id: data.orderId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    const measurer = await prisma.user.findUnique({ where: { id: data.measurerId } });
    if (!measurer) throw { status: 404, message: 'Замерщик не найден' };
    return prisma.measurement.create({
      data: {
        orderId: data.orderId,
        measurerId: data.measurerId,
        scheduledAt: new Date(data.scheduledAt),
        address: data.address,
        notes: data.notes || null,
        status: 'SCHEDULED',
      },
    });
  },

  async update(id: string, data: Record<string, unknown>, actor?: UserPayload) {
    const m = await prisma.measurement.findUnique({ where: { id } });
    if (!m) throw { status: 404, message: 'Замер не найден' };
    assertMeasurerOwnership(m, actor);
    // Замерщик не может переназначить замер другому
    if (actor?.role === 'MEASURER') delete data.measurerId;
    if (data.scheduledAt) data.scheduledAt = new Date(data.scheduledAt as string);
    return prisma.measurement.update({ where: { id }, data });
  },

  async complete(id: string, data: { completedAt?: string; notes?: string }, actor?: UserPayload) {
    const m = await prisma.measurement.findUnique({ where: { id } });
    if (!m) throw { status: 404, message: 'Замер не найден' };
    assertMeasurerOwnership(m, actor);
    const result = await prisma.$transaction(async (tx) => {
      // Статус заказа двигается только вперёд
      const order = await tx.order.findUnique({ where: { id: m.orderId } });
      if (order && statusIndex(order.status) < statusIndex('MEASUREMENT_DONE')) {
        await tx.order.update({ where: { id: m.orderId }, data: { status: 'MEASUREMENT_DONE' } });
      }
      return tx.measurement.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          completedAt: data.completedAt ? new Date(data.completedAt) : new Date(),
          notes: data.notes || m.notes,
        },
      });
    });
    const { automationService } = await import('../automations/service.js');
    await automationService.triggerEvent('MEASUREMENT_DONE', m.orderId).catch(() => undefined);
    return result;
  },

  async addRoom(measurementId: string, data: { name: string; data: Record<string, unknown> }, actor?: UserPayload) {
    const m = await prisma.measurement.findUnique({ where: { id: measurementId } });
    if (!m) throw { status: 404, message: 'Замер не найден' };
    assertMeasurerOwnership(m, actor);
    return prisma.measurementRoom.create({
      data: { measurementId, name: data.name, data: data.data as any },
    });
  },
};
