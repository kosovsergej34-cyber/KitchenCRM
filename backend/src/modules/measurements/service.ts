import prisma from '../../config/prisma.js';

export const measurementService = {
  async list(query: { page: number; pageSize: number; status?: string; measurerId?: string; from?: string; to?: string }) {
    const { page, pageSize, status, measurerId, from, to } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (measurerId) where.measurerId = measurerId;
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

  async getById(id: string) {
    const m = await prisma.measurement.findUnique({
      where: { id },
      include: { rooms: true, order: true, measurer: { select: { id: true, firstName: true, lastName: true } } },
    });
    if (!m) throw { status: 404, message: 'Замер не найден' };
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

  async update(id: string, data: Record<string, unknown>) {
    const m = await prisma.measurement.findUnique({ where: { id } });
    if (!m) throw { status: 404, message: 'Замер не найден' };
    if (data.scheduledAt) data.scheduledAt = new Date(data.scheduledAt as string);
    return prisma.measurement.update({ where: { id }, data });
  },

  async complete(id: string, data: { completedAt?: string; notes?: string }) {
    const m = await prisma.measurement.findUnique({ where: { id } });
    if (!m) throw { status: 404, message: 'Замер не найден' };
    // Меняем статус заказа на MEASURED
    await prisma.order.update({ where: { id: m.orderId }, data: { status: 'MEASUREMENT_DONE' } });
    return prisma.measurement.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        completedAt: data.completedAt ? new Date(data.completedAt) : new Date(),
        notes: data.notes || m.notes,
      },
    });
  },

  async addRoom(measurementId: string, data: { name: string; data: Record<string, unknown> }) {
    const m = await prisma.measurement.findUnique({ where: { id: measurementId } });
    if (!m) throw { status: 404, message: 'Замер не найден' };
    return prisma.measurementRoom.create({
      data: { measurementId, name: data.name, data: data.data as any },
    });
  },
};
