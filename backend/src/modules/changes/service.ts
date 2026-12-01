import prisma from '../../config/prisma.js';

export const changeService = {
  async list(query: { orderId?: string; status?: string }) {
    const where: Record<string, unknown> = {};
    if (query.orderId) where.orderId = query.orderId;
    if (query.status) where.status = query.status;
    return prisma.changeRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { order: { select: { id: true, number: true, client: { select: { firstName: true, lastName: true } } } } },
    });
  },

  async create(data: {
    orderId: string;
    designId?: string;
    initiator: string;
    description: string;
    reason?: string;
    costDelta: number;
    costDeltaPlanned: number;
    scheduleDelta: number;
    oldVersion?: string;
    newVersion?: string;
  }) {
    return prisma.changeRequest.create({
      data: {
        orderId: data.orderId,
        designId: data.designId || null,
        initiator: data.initiator as any,
        description: data.description,
        reason: data.reason || null,
        costDelta: data.costDelta,
        costDeltaPlanned: data.costDeltaPlanned,
        scheduleDelta: data.scheduleDelta,
        oldVersion: data.oldVersion || null,
        newVersion: data.newVersion || null,
        status: 'DRAFT',
      },
    });
  },

  async sendToClient(id: string) {
    const cr = await prisma.changeRequest.findUnique({ where: { id } });
    if (!cr) throw { status: 404, message: 'Запрос не найден' };
    return prisma.changeRequest.update({
      where: { id },
      data: { status: 'PENDING_CLIENT' },
    });
  },

  async clientDecision(id: string, approved: boolean, decision?: string) {
    const cr = await prisma.changeRequest.findUnique({ where: { id } });
    if (!cr) throw { status: 404, message: 'Запрос не найден' };
    if (cr.status !== 'PENDING_CLIENT') throw { status: 400, message: 'Запрос не на согласовании' };
    return prisma.changeRequest.update({
      where: { id },
      data: {
        status: approved ? 'APPROVED' : 'REJECTED',
        clientDecision: decision || (approved ? 'Одобрено' : 'Отклонено'),
        clientDecidedAt: new Date(),
      },
    });
  },

  async sendToProduction(id: string) {
    const cr = await prisma.changeRequest.findUnique({ where: { id } });
    if (!cr) throw { status: 404, message: 'Запрос не найден' };
    if (cr.status !== 'APPROVED') throw { status: 400, message: 'Запрос должен быть одобрен клиентом' };
    return prisma.changeRequest.update({
      where: { id },
      data: { status: 'IMPLEMENTED', sentToProduction: true },
    });
  },
};
