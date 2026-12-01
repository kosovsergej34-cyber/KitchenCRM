import prisma from '../../config/prisma.js';
import { generateDocNumber } from '../../utils/helpers.js';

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
    const yearStart = new Date(new Date().getFullYear(), 0, 1);
    const seq = await prisma.document.count({ where: { createdAt: { gte: yearStart } } });
    const number = generateDocNumber(prefix, seq + 1);

    // В реальном проекте здесь генерация docx/pdf из шаблона и загрузка в S3.
    // Для каркаса — создаём запись с fileUrl=null.
    return prisma.document.create({
      data: {
        orderId: data.orderId,
        type: data.type as any,
        number,
        status: 'DRAFT',
        fileUrl: null,
      },
    });
  },

  async updateStatus(id: string, status: string, signedAt?: string) {
    const d = await prisma.document.findUnique({ where: { id } });
    if (!d) throw { status: 404, message: 'Документ не найден' };
    // Если договор подписан — переводим заказ в CONTRACTED
    if (status === 'SIGNED' && d.type === 'CONTRACT') {
      await prisma.order.update({ where: { id: d.orderId }, data: { status: 'CONTRACTED' } });
    }
    return prisma.document.update({
      where: { id },
      data: {
        status: status as any,
        signedAt: signedAt ? new Date(signedAt) : (status === 'SIGNED' ? new Date() : null),
      },
    });
  },
};
