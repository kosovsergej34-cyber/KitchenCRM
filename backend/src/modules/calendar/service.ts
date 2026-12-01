import prisma from '../../config/prisma.js';

export const calendarService = {
  async list(query: { from?: string; to?: string; type?: string; orderId?: string }) {
    const where: Record<string, unknown> = {};
    if (query.type) where.type = query.type;
    if (query.orderId) where.orderId = query.orderId;
    if (query.from || query.to) {
      where.startAt = {};
      if (query.from) (where.startAt as any).gte = new Date(query.from);
      if (query.to) (where.startAt as any).lte = new Date(query.to);
    }
    return prisma.calendarEvent.findMany({
      where,
      orderBy: { startAt: 'asc' },
      include: {
        order: { select: { id: true, number: true } },
        client: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  },

  async create(data: {
    type: string; title: string; description?: string;
    orderId?: string; clientId?: string;
    startAt: string; endAt?: string; location?: string;
    isAllDay: boolean; assignedTo?: string;
  }) {
    return prisma.calendarEvent.create({
      data: {
        type: data.type as any,
        title: data.title,
        description: data.description || null,
        orderId: data.orderId || null,
        clientId: data.clientId || null,
        startAt: new Date(data.startAt),
        endAt: data.endAt ? new Date(data.endAt) : null,
        location: data.location || null,
        isAllDay: data.isAllDay,
        assignedTo: data.assignedTo || null,
      },
    });
  },

  async toggleComplete(id: string) {
    const e = await prisma.calendarEvent.findUnique({ where: { id } });
    if (!e) throw { status: 404, message: 'Событие не найдено' };
    return prisma.calendarEvent.update({
      where: { id },
      data: { isCompleted: !e.isCompleted },
    });
  },

  async delete(id: string) {
    return prisma.calendarEvent.delete({ where: { id } });
  },

  /** Сегодняшние события */
  async today() {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    return prisma.calendarEvent.findMany({
      where: { startAt: { gte: start, lte: end }, isCompleted: false },
      orderBy: { startAt: 'asc' },
      include: {
        order: { select: { id: true, number: true } },
        client: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  },
};
