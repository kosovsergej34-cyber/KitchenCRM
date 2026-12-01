import prisma from '../../config/prisma.js';
import { generateOrderNumber } from '../../utils/helpers.js';
import { nextSequence, yearScope } from '../../utils/counters.js';
import { transitionOrder } from '../../services/orderTransitions.js';
import { ORDER_STATUS_FLOW } from '../../utils/order-status.js';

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

    // Транзакция: атомарный номер + заказ + все 20 этапов сразу
    return prisma.$transaction(async (tx) => {
      const seq = await nextSequence(tx, yearScope('ORD'));
      const number = generateOrderNumber(seq);

      const order = await tx.order.create({
        data: {
          number,
          clientId: data.clientId,
          managerId: data.managerId || null,
          status: 'NEW_REQUEST',
        },
        include: { client: true },
      });

      await tx.orderStage.createMany({
        data: ORDER_STATUS_FLOW.map((status, idx) => ({
          orderId: order.id,
          status: status as any,
          statusOrder: idx + 1,
          isCompleted: idx === 0,
          actualStart: idx === 0 ? new Date() : null,
          actualEnd: idx === 0 ? new Date() : null,
        })),
      });

      return order;
    }).then(async (order) => {
      // Бизнес-операция порождает событие автоматизации
      const { automationService } = await import('../automations/service.js');
      await automationService.triggerEvent('NEW_REQUEST', order.id).catch(() => undefined);
      return order;
    });
  },

  async update(id: string, data: Record<string, unknown>) {
    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return prisma.order.update({ where: { id }, data });
  },

  /**
   * Смена статуса через центральную state machine.
   * Переход назад разрешён только OWNER (ручная коррекция).
   */
  async updateStatus(id: string, status: string, actorRole?: string) {
    return prisma.$transaction(async (tx) => {
      return transitionOrder(tx, id, status, {
        allowBackward: actorRole === 'OWNER',
        // OWNER может принудительно скорректировать статус без предусловий
        skipPreconditions: actorRole === 'OWNER',
      });
    });
  },

  async cancel(id: string, actorId?: string) {
    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    if (['ACCEPTANCE', 'CLOSING', 'WARRANTY', 'CANCELLED'].includes(order.status)) {
      throw { status: 400, message: 'Нельзя отменить завершённый или уже отменённый заказ' };
    }
    // БЕЗ физического удаления. Отдельный терминальный статус CANCELLED:
    // отмена не маскируется под успешное закрытие (CLOSING) и видна
    // в финансовой сводке отдельной строкой (возврат/удержание).
    return prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({ where: { id }, data: { status: 'CANCELLED' } });
      await tx.auditLog.create({
        data: {
          action: 'STATUS_CHANGE',
          entity: 'order',
          entityId: id,
          orderId: id,
          userId: actorId || null,
          description: `Заказ ${order.number} ОТМЕНЁН (оплачено ${order.paidAmount} из ${order.totalAmount} — возврат/удержание решается отдельно)`,
          oldValue: order.status,
          newValue: 'CANCELLED',
        },
      });
      return updated;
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
    // Атомарно: создание позиции + пересчёт суммы в одной транзакции
    return prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (!order) throw { status: 404, message: 'Заказ не найден' };
      const item = await tx.orderItem.create({
        data: {
          orderId,
          name: data.name,
          specification: data.specification as any,
          quantity: data.quantity,
          unitPrice: data.unitPrice,
        },
      });
      const items = await tx.orderItem.findMany({ where: { orderId } });
      const total = items.reduce((sum, i) => sum + Number(i.unitPrice) * i.quantity, 0);
      await tx.order.update({ where: { id: orderId }, data: { totalAmount: total } });
      return item;
    });
  },

  async recalcTotal(orderId: string) {
    return prisma.$transaction(async (tx) => {
      const items = await tx.orderItem.findMany({ where: { orderId } });
      const total = items.reduce((sum, i) => sum + Number(i.unitPrice) * i.quantity, 0);
      await tx.order.update({ where: { id: orderId }, data: { totalAmount: total } });
    });
  },
};
