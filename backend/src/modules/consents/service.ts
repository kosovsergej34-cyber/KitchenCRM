import prisma from '../../config/prisma.js';

export const consentService = {
  async list(query: { clientId?: string; status?: string }) {
    const where: Record<string, unknown> = {};
    if (query.clientId) where.clientId = query.clientId;
    if (query.status) where.status = query.status;
    return prisma.consentRecord.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { client: { select: { id: true, firstName: true, lastName: true, phone: true } } },
    });
  },

  /** Дать согласие */
  async give(clientId: string, version: string, ipAddress?: string) {
    // Деактивируем предыдущие активные согласия
    await prisma.consentRecord.updateMany({
      where: { clientId, status: 'ACTIVE' },
      data: { status: 'WITHDRAWN', withdrawnAt: new Date() },
    });
    return prisma.consentRecord.create({
      data: { clientId, version, status: 'ACTIVE', ipAddress },
    });
  },

  /** Отозвать согласие + фактическое обезличивание ПДн */
  async withdraw(clientId: string) {
    const client = await prisma.client.findUnique({ where: { id: clientId } });
    if (!client) throw { status: 404, message: 'Клиент не найден' };

    // Нельзя обезличить клиента с незавершёнными заказами —
    // данные нужны для исполнения договора (ст. 6 152-ФЗ).
    const activeOrder = await prisma.order.findFirst({
      where: { clientId, status: { notIn: ['CLOSING', 'WARRANTY'] } },
    });
    if (activeOrder) {
      await prisma.consentRecord.updateMany({
        where: { clientId, status: 'ACTIVE' },
        data: { status: 'WITHDRAWN', withdrawnAt: new Date() },
      });
      return {
        withdrawn: true,
        anonymized: false,
        note: `Согласие отозвано. Обезличивание отложено: есть незавершённый заказ ${activeOrder.number}. Данные обрабатываются для исполнения договора.`,
      };
    }

    // Транзакция: отзыв согласия + реальное обезличивание ПДн
    await prisma.$transaction(async (tx) => {
      await tx.consentRecord.updateMany({
        where: { clientId, status: 'ACTIVE' },
        data: { status: 'WITHDRAWN', withdrawnAt: new Date() },
      });
      const suffix = clientId.slice(0, 8);
      await tx.client.update({
        where: { id: clientId },
        data: {
          firstName: 'Удалено',
          lastName: `(${suffix})`,
          // phone уникален — заменяем на невалидный маркер с суффиксом id
          phone: `del_${suffix}`,
          email: null,
          address: null,
          notes: null,
          status: 'ARCHIVED',
        },
      });
    });

    return { withdrawn: true, anonymized: true, note: 'Согласие отозвано, персональные данные обезличены.' };
  },

  /** Проверить, есть ли активное согласие */
  async checkActive(clientId: string) {
    const active = await prisma.consentRecord.findFirst({
      where: { clientId, status: 'ACTIVE' },
    });
    return { hasActiveConsent: !!active, version: active?.version, givenAt: active?.givenAt };
  },
};
