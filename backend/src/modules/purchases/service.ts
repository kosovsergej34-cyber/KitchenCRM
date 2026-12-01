import prisma from '../../config/prisma.js';
import { generateDocNumber } from '../../utils/helpers.js';

export const purchaseService = {
  async list(query: { page: number; pageSize: number; status?: string; orderId?: string; supplierId?: string }) {
    const { page, pageSize, status, orderId, supplierId } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (orderId) where.orderId = orderId;
    if (supplierId) where.supplierId = supplierId;
    const [items, total] = await Promise.all([
      prisma.purchaseRequest.findMany({
        where, skip, take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          order: { select: { id: true, number: true } },
          supplier: { select: { id: true, name: true } },
          _count: { select: { items: true, deliveries: true } },
        },
      }),
      prisma.purchaseRequest.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async getById(id: string) {
    const p = await prisma.purchaseRequest.findUnique({
      where: { id },
      include: {
        order: true,
        supplier: true,
        items: { include: { deliveryItems: true } },
        deliveries: { orderBy: { createdAt: 'desc' }, include: { items: true } },
      },
    });
    if (!p) throw { status: 404, message: 'Заявка на закупку не найдена' };
    return p;
  },

  async create(data: {
    orderId?: string;
    supplierId?: string;
    notes?: string;
    items: { name: string; materialCode?: string; quantity: number; unit: string; unitPrice: number; notes?: string }[];
  }) {
    const yearStart = new Date(new Date().getFullYear(), 0, 1);
    const seq = await prisma.purchaseRequest.count({ where: { createdAt: { gte: yearStart } } });
    const number = generateDocNumber('PUR', seq + 1);
    const total = data.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);

    return prisma.$transaction(async (tx) => {
      return tx.purchaseRequest.create({
        data: {
          number,
          orderId: data.orderId || null,
          supplierId: data.supplierId || null,
          notes: data.notes || null,
          totalAmount: total,
          status: 'DRAFT',
          items: {
            create: data.items.map((i) => ({
              name: i.name,
              materialCode: i.materialCode || null,
              quantity: i.quantity,
              unit: i.unit,
              unitPrice: i.unitPrice,
              notes: i.notes || null,
            })),
          },
        },
        include: { items: true },
      });
    });
  },

  async updateStatus(id: string, status: string, userId?: string) {
    const p = await prisma.purchaseRequest.findUnique({ where: { id } });
    if (!p) throw { status: 404, message: 'Заявка не найдена' };
    const updateData: Record<string, unknown> = { status: status as any };
    if (status === 'APPROVED') { updateData.approvedBy = userId; updateData.approvedAt = new Date(); }
    if (status === 'ORDERED') { updateData.orderedAt = new Date(); }
    if (status === 'CLOSED') { updateData.closedAt = new Date(); }
    return prisma.purchaseRequest.update({ where: { id }, data: updateData });
  },

  /** Создать поступление со строками — транзакционно */
  async addDelivery(purchaseRequestId: string, items: { purchaseItemId: string; receivedQuantity: number; note?: string }[], notes?: string) {
    return prisma.$transaction(async (tx) => {
      const p = await tx.purchaseRequest.findUnique({
        where: { id: purchaseRequestId },
        include: { items: true, supplier: true },
      });
      if (!p) throw { status: 404, message: 'Заявка не найдена' };

      // Проверка соответствия поставщика
      if (!p.supplierId) {
        throw { status: 400, message: 'Поставщик не назначен. Назначьте поставщика перед приёмкой.' };
      }

      // Проверка: суммарное поступление не превышает заказанное количество
      for (const item of items) {
        const pi = p.items.find((i) => i.id === item.purchaseItemId);
        if (!pi) throw { status: 400, message: `Позиция ${item.purchaseItemId} не найдена в заявке` };
        const alreadyReceived = Number(pi.receivedQuantity);
        if (alreadyReceived + item.receivedQuantity > Number(pi.quantity)) {
          throw {
            status: 400,
            message: `Превышение количества: позиция "${pi.name}", заказано ${pi.quantity}, уже получено ${alreadyReceived}, поступление ${item.receivedQuantity}`,
          };
        }
      }

      const seq = await tx.purchaseDelivery.count({ where: { purchaseRequestId } });
      const number = `${p.number}-D${seq + 1}`;

      // Создаём поступление со строками
      const delivery = await tx.purchaseDelivery.create({
        data: {
          purchaseRequestId,
          number,
          notes: notes || null,
          status: 'RECEIVED',
          receivedAt: new Date(),
          items: {
            create: items.map((item) => ({
              purchaseItemId: item.purchaseItemId,
              receivedQuantity: item.receivedQuantity,
              note: item.note || null,
            })),
          },
        },
        include: { items: true },
      });

      // Обновляем receivedQuantity по каждой позиции
      for (const item of items) {
        const pi = p.items.find((i) => i.id === item.purchaseItemId)!;
        const newReceived = Number(pi.receivedQuantity) + item.receivedQuantity;
        await tx.purchaseItem.update({
          where: { id: item.purchaseItemId },
          data: { receivedQuantity: newReceived },
        });
      }

      // Проверяем: все ли позиции полностью получены
      const refreshedItems = await tx.purchaseItem.findMany({ where: { purchaseRequestId } });
      const allReceived = refreshedItems.every((i) => Number(i.receivedQuantity) >= Number(i.quantity));
      const partiallyReceived = refreshedItems.some((i) => Number(i.receivedQuantity) > 0) && !allReceived;

      if (allReceived) {
        await tx.purchaseRequest.update({
          where: { id: purchaseRequestId },
          data: { status: 'RECEIVED' },
        });
      } else if (partiallyReceived) {
        await tx.purchaseRequest.update({
          where: { id: purchaseRequestId },
          data: { status: 'PARTIALLY_RECEIVED' },
        });
      }

      return delivery;
    });
  },

  async updateDelivery(id: string, data: { status?: string; notes?: string }) {
    const d = await prisma.purchaseDelivery.findUnique({ where: { id } });
    if (!d) throw { status: 404, message: 'Поступление не найдено' };
    const updateData: Record<string, unknown> = {};
    if (data.status) {
      updateData.status = data.status as any;
      if (data.status === 'RECEIVED') updateData.receivedAt = new Date();
      if (data.status === 'CHECKED') updateData.checkedAt = new Date();
    }
    if (data.notes !== undefined) updateData.notes = data.notes;
    return prisma.purchaseDelivery.update({ where: { id }, data: updateData });
  },

  // ── Поставщики ──
  async listSuppliers() {
    return prisma.supplier.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { purchaseRequests: true } } } });
  },

  async createSupplier(data: { name: string; contactPerson?: string; phone?: string; email?: string; inn?: string }) {
    return prisma.supplier.create({ data: { ...data, email: data.email || null } });
  },

  async updateSupplier(id: string, data: Record<string, unknown>) {
    return prisma.supplier.update({ where: { id }, data });
  },
};
