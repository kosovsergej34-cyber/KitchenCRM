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

  /** Отозвать согласие */
  async withdraw(clientId: string) {
    await prisma.consentRecord.updateMany({
      where: { clientId, status: 'ACTIVE' },
      data: { status: 'WITHDRAWN', withdrawnAt: new Date() },
    });
    // Обезличивание: в реальной системе здесь маскировка ПД
    return { withdrawn: true, note: 'Согласие отозвано. Персональные данные подлежат обезличиванию.' };
  },

  /** Проверить, есть ли активное согласие */
  async checkActive(clientId: string) {
    const active = await prisma.consentRecord.findFirst({
      where: { clientId, status: 'ACTIVE' },
    });
    return { hasActiveConsent: !!active, version: active?.version, givenAt: active?.givenAt };
  },
};
