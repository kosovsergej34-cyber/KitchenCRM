import prisma from '../../config/prisma.js';

interface CalcLine {
  category: string;
  priceItemId?: string;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
}

export const calculatorService = {
  async list(query: { page: number; pageSize: number; orderId?: string; status?: string }) {
    const { page, pageSize, orderId, status } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (orderId) where.orderId = orderId;
    if (status) where.status = status;
    const [items, total] = await Promise.all([
      prisma.calculation.findMany({
        where, skip, take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: { order: { select: { id: true, number: true } }, design: { select: { id: true, version: true } } },
      }),
      prisma.calculation.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async getById(id: string) {
    const c = await prisma.calculation.findUnique({
      where: { id },
      include: { order: true, design: true },
    });
    if (!c) throw { status: 404, message: 'Расчёт не найден' };
    return c;
  },

  async create(data: { orderId: string; designId?: string }) {
    const order = await prisma.order.findUnique({ where: { id: data.orderId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    const versionCount = await prisma.calculation.count({ where: { orderId: data.orderId } });
    return prisma.calculation.create({
      data: {
        orderId: data.orderId,
        designId: data.designId || null,
        version: versionCount + 1,
        status: 'DRAFT',
        totalCost: 0,
        breakdown: [],
      },
    });
  },

  /** Пересчёт итоговой суммы на основе breakdown + наценки */
  computeTotal(breakdown: CalcLine[], margin: number): number {
    const subtotal = breakdown.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
    return Math.round((subtotal * (1 + margin / 100)) * 100) / 100;
  },

  async updateBreakdown(id: string, breakdown: CalcLine[], margin: number) {
    const c = await prisma.calculation.findUnique({ where: { id } });
    if (!c) throw { status: 404, message: 'Расчёт не найден' };
    // FINAL-расчёт неизменяем: для правок создаётся новая версия (create),
    // иначе order.totalAmount разойдётся с утверждённым расчётом.
    if (c.status === 'FINAL') {
      throw { status: 422, message: 'FINAL-расчёт нельзя редактировать. Создайте новую версию расчёта.' };
    }
    const total = this.computeTotal(breakdown, margin);
    return prisma.calculation.update({
      where: { id },
      data: { breakdown: breakdown as any, totalCost: total },
    });
  },

  async finalize(id: string) {
    // Транзакция: статус расчёта + статус/сумма заказа меняются атомарно.
    return prisma.$transaction(async (tx) => {
      const c = await tx.calculation.findUnique({ where: { id } });
      if (!c) throw { status: 404, message: 'Расчёт не найден' };
      if (c.status === 'FINAL') return c; // идемпотентность
      if (Number(c.totalCost) <= 0) {
        throw { status: 422, message: 'Нельзя утвердить пустой расчёт (сумма 0)' };
      }

      // Предыдущие FINAL-версии по этому заказу помечаем архивными
      await tx.calculation.updateMany({
        where: { orderId: c.orderId, status: 'FINAL', id: { not: id } },
        data: { status: 'ARCHIVED' as any },
      });

      const updated = await tx.calculation.update({ where: { id }, data: { status: 'FINAL' } });
      await tx.order.update({
        where: { id: c.orderId },
        data: { status: 'CALC_APPROVED', totalAmount: c.totalCost },
      });
      return updated;
    });
  },

  // ── Прейскурант ──
  async listPriceItems(query: { category?: string; isActive?: string }) {
    const where: Record<string, unknown> = {};
    if (query.category) where.category = query.category;
    if (query.isActive !== undefined) where.isActive = query.isActive === 'true';
    return prisma.priceItem.findMany({ where, orderBy: { category: 'asc' } });
  },

  async createPriceItem(data: { category: string; name: string; unit: string; unitPrice: number }) {
    return prisma.priceItem.create({ data: { ...data, category: data.category as any } });
  },

  async updatePriceItem(id: string, data: Record<string, unknown>) {
    return prisma.priceItem.update({ where: { id }, data });
  },
};
