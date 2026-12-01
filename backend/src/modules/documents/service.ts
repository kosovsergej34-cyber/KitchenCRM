import prisma from '../../config/prisma.js';
import { generateDocNumber } from '../../utils/helpers.js';
import { nextSequence, yearScope } from '../../utils/counters.js';
import { statusIndex } from '../../services/orderTransitions.js';
import { automationService } from '../automations/service.js';

export const documentService = {
  async list(query: { page: number; pageSize: number; orderId?: string; type?: string; status?: string }) {
    const { page, pageSize, orderId, type, status } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (orderId) where.orderId = orderId;
    if (type) where.type = type;
    if (status) where.status = status;
    const [items, total] = await Promise.all([
      prisma.document.findMany({ where, skip, take: pageSize, orderBy: { createdAt: 'desc' } }),
      prisma.document.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async getById(id: string) {
    const d = await prisma.document.findUnique({ where: { id }, include: { order: true } });
    if (!d) throw { status: 404, message: 'Документ не найден' };
    return d;
  },

  async generate(data: { orderId: string; type: string }) {
    const order = await prisma.order.findUnique({
      where: { id: data.orderId },
      include: { client: true, items: true },
    });
    if (!order) throw { status: 404, message: 'Заказ не найден' };

    const prefixes: Record<string, string> = {
      CONTRACT: 'DOG',
      SPECIFICATION: 'SPC',
      ACT: 'ACT',
      INVOICE: 'INV',
      WARRANTY_CERTIFICATE: 'WRN',
    };
    const prefix = prefixes[data.type] || 'DOC';

    // В реальном проекте здесь генерация docx/pdf из шаблона и загрузка в S3.
    // Нумерация — атомарный счётчик по типу и году (уникальность — в БД).
    return prisma.$transaction(async (tx) => {
      const seq = await nextSequence(tx, yearScope(prefix));
      const number = generateDocNumber(prefix, seq);
      return tx.document.create({
        data: {
          orderId: data.orderId,
          type: data.type as any,
          number,
          status: 'DRAFT',
          fileUrl: null,
        },
      });
    });
  },

  async updateStatus(id: string, status: string, signedAt?: string) {
    const d = await prisma.document.findUnique({ where: { id } });
    if (!d) throw { status: 404, message: 'Документ не найден' };

    const contractSigned = status === 'SIGNED' && d.type === 'CONTRACT' && d.status !== 'SIGNED';

    const updated = await prisma.$transaction(async (tx) => {
      // Подписание договора продвигает заказ до CONTRACT только вперёд (без отката)
      if (contractSigned) {
        const order = await tx.order.findUnique({ where: { id: d.orderId } });
        if (order && statusIndex(order.status) < statusIndex('CONTRACT')) {
          await tx.order.update({ where: { id: d.orderId }, data: { status: 'CONTRACT' } });
        }
      }
      return tx.document.update({
        where: { id },
        data: {
          status: status as any,
          signedAt: signedAt ? new Date(signedAt) : (status === 'SIGNED' ? new Date() : null),
        },
      });
    });

    // Бизнес-операция сама порождает событие автоматизации
    if (contractSigned) {
      await automationService.triggerEvent('CONTRACT_SIGNED', d.orderId).catch(() => {
        /* сбой автоматизации не должен ломать подписание */
      });
    }

    return updated;
  },
};
