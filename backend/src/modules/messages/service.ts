import prisma from '../../config/prisma.js';
import { logger } from '../../config/logger.js';
import { dispatchMessage, isDispatchableChannel } from '../../services/messagingService.js';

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
    const message = await prisma.messageLog.create({
      data: {
        channel: data.channel as any,
        direction: data.direction as any,
        sender: data.sender,
        recipient: data.recipient,
        body: data.body,
        attachments: data.attachments || null,
        clientId: data.clientId || null,
        orderId: data.orderId || null,
        // Для исходящих отправляемых каналов стартуем с PENDING:
        // SENT выставляется только после подтверждения провайдера
        deliveryStatus: (data.direction === 'OUTGOING' && isDispatchableChannel(data.channel)
          ? 'PENDING'
          : data.deliveryStatus) as any,
        externalId: data.externalId || null,
      },
    });

    // Реальная отправка исходящих через канальный адаптер
    if (data.direction === 'OUTGOING' && isDispatchableChannel(data.channel)) {
      const result = await dispatchMessage({
        channel: data.channel,
        recipient: data.recipient,
        body: data.body,
      });
      return prisma.messageLog.update({
        where: { id: message.id },
        data: {
          deliveryStatus: result.accepted ? 'SENT' : 'FAILED',
          externalId: result.externalId || message.externalId,
          // Ошибку доставки сохраняем в attachments-поле журнала? Нет —
          // дополняем body недопустимо; логируем в приложении.
        },
      }).then((updated) => {
        if (!result.accepted) {
          logger.warn(`Сообщение ${message.id} (${data.channel} -> ${data.recipient}) не отправлено: ${result.error}`);
        }
        return updated;
      });
    }

    return message;
  },

  async updateStatus(id: string, status: string) {
    return prisma.messageLog.update({
      where: { id },
      data: { deliveryStatus: status as any },
    });
  },
};
