import prisma from '../../config/prisma.js';
import { generateOrderNumber } from '../../utils/helpers.js';

export const orderService = {
  async list(query: {
    page: number;
    pageSize: number;
    status?: string;
    clientId?: string;
    managerId?: string;
    search?: string;
  }) {
    const { page, pageSize, status, clientId, managerId, search } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (clientId) where.clientId = clientId;
    if (managerId) where.managerId = managerId;
    if (search) {
      where.OR = [
        { number: { contains: search, mode: 'insensitive' } },
        { client: { firstName: { contains: search, mode: 'insensitive' } } },
        { client: { lastName: { contains: search, mode: 'insensitive' } } },
        { client: { phone: { contains: search } } },
      ];
    }
    const [items, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          client: { select: { id: true, firstName: true, lastName: true, phone: true } },
          manager: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      prisma.order.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async getById(id: string) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        client: true,
        manager: { select: { id: true, firstName: true, lastName: true } },
        items: true,
      },
    });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return order;
  },

  async create(data: { clientId: string; managerId?: string }) {
    const client = await prisma.client.findUnique({ where: { id: data.clientId } });
    if (!client) throw { status: 404, message: 'Клиент не найден' };

    // Подсчёт существующих заказов за год для сквозной нумерации
    const yearStart = new Date(new Date().getFullYear(), 0, 1);
    const count = await prisma.order.count({ where: { createdAt: { gte: yearStart } } });
    const number = generateOrderNumber(count + 1);

    return prisma.order.create({
      data: {
        number,
        clientId: data.clientId,
        managerId: data.managerId || null,
        status: 'NEW_REQUEST',
      },
      include: { client: true },
    });
  },

  async update(id: string, data: Record<string, unknown>) {
    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return prisma.order.update({ where: { id }, data });
  },

  async updateStatus(id: string, status: string) {
    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return prisma.order.update({
      where: { id },
      data: { status: status as any },
    });
  },

  async cancel(id: string) {
    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    if (['ACCEPTANCE', 'CLOSING', 'WARRANTY'].includes(order.status)) {
      throw { status: 400, message: 'Нельзя отменить завершённый заказ' };
    }
    // БЕЗ физического удаления — помечаем как отменённый
    // Данные (платежи, документы, задания) сохраняются для истории
    return prisma.order.update({
      where: { id },
      data: { status: 'CLOSING' }, // отменён = закрытие с пометкой
    });
  },

  async listItems(orderId: string) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return prisma.orderItem.findMany({ where: { orderId } });
  },

  async addItem(orderId: string, data: {
    name: string;
    specification: Record<string, unknown>;
    quantity: number;
    unitPrice: number;
  }) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    const item = await prisma.orderItem.create({
      data: {
        orderId,
        name: data.name,
        specification: data.specification as any,
        quantity: data.quantity,
        unitPrice: data.unitPrice,
      },
    });
    // Пересчёт суммы заказа
    await this.recalcTotal(orderId);
    return item;
  },

  async recalcTotal(orderId: string) {
    const items = await prisma.orderItem.findMany({ where: { orderId } });
    const total = items.reduce((sum, i) => sum + Number(i.unitPrice) * i.quantity, 0);
    await prisma.order.update({ where: { id: orderId }, data: { totalAmount: total } });
  },
};
