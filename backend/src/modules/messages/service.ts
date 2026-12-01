import prisma from '../../config/prisma.js';

export const messageService = {
  async list(query: { page: number; pageSize: number; channel?: string; clientId?: string; orderId?: string; direction?: string }) {
    const { page, pageSize, channel, clientId, orderId, direction } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (channel) where.channel = channel;
    if (clientId) where.clientId = clientId;
    if (orderId) where.orderId = orderId;
    if (direction) where.direction = direction;
    const [items, total] = await Promise.all([
      prisma.messageLog.findMany({
        where, skip, take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          client: { select: { id: true, firstName: true, lastName: true } },
          order: { select: { id: true, number: true } },
        },
      }),
      prisma.messageLog.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async create(data: {
    channel: string; direction: string; sender: string; recipient: string;
    body: string; attachments?: string; clientId?: string; orderId?: string;
    deliveryStatus: string; externalId?: string;
  }) {
    return prisma.messageLog.create({
      data: {
        channel: data.channel as any,
        direction: data.direction as any,
        sender: data.sender,
        recipient: data.recipient,
        body: data.body,
        attachments: data.attachments || null,
        clientId: data.clientId || null,
        orderId: data.orderId || null,
        deliveryStatus: data.deliveryStatus as any,
        externalId: data.externalId || null,
      },
    });
  },

  async updateStatus(id: string, status: string) {
    return prisma.messageLog.update({
      where: { id },
      data: { deliveryStatus: status as any },
    });
  },
};
