import prisma from '../../config/prisma.js';
import { ORDER_STATUS_FLOW } from '../../utils/order-status.js';

export const stageService = {
  /** Создать все 20 этапов для заказа */
  async initStages(orderId: string) {
    const existing = await prisma.orderStage.findMany({ where: { orderId } });
    if (existing.length > 0) return existing;

    const stages = ORDER_STATUS_FLOW.map((status, idx) => ({
      orderId,
      status: status as any,
      statusOrder: idx + 1,
      isCompleted: idx === 0, // первый этап автоматически выполнен
      actualStart: idx === 0 ? new Date() : null,
      actualEnd: idx === 0 ? new Date() : null,
    }));

    return prisma.orderStage.createMany({ data: stages });
  },

  /** Получить все этапы заказа */
  async listByOrder(orderId: string) {
    return prisma.orderStage.findMany({
      where: { orderId },
      orderBy: { statusOrder: 'asc' },
      include: {
        responsible: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  },

  /** Обновить этап */
  async update(id: string, data: {
    plannedStart?: string;
    plannedEnd?: string;
    actualStart?: string;
    actualEnd?: string;
    responsibleId?: string | null;
    notes?: string;
    isCompleted?: boolean;
  }) {
    const updateData: Record<string, unknown> = {};
    if (data.plannedStart !== undefined) updateData.plannedStart = data.plannedStart ? new Date(data.plannedStart) : null;
    if (data.plannedEnd !== undefined) updateData.plannedEnd = data.plannedEnd ? new Date(data.plannedEnd) : null;
    if (data.actualStart !== undefined) updateData.actualStart = data.actualStart ? new Date(data.actualStart) : null;
    if (data.actualEnd !== undefined) updateData.actualEnd = data.actualEnd ? new Date(data.actualEnd) : null;
    if (data.responsibleId !== undefined) updateData.responsibleId = data.responsibleId;
    if (data.notes !== undefined) updateData.notes = data.notes;
    if (data.isCompleted !== undefined) {
      updateData.isCompleted = data.isCompleted;
      if (data.isCompleted && !data.actualEnd) updateData.actualEnd = new Date();
    }
    return prisma.orderStage.update({ where: { id }, data: updateData });
  },

  /** Завершить этап и перейти к следующему */
  async completeStage(orderId: string, status: string) {
    const stage = await prisma.orderStage.findUnique({
      where: { orderId_status: { orderId, status: status as any } },
    });
    if (!stage) throw { status: 404, message: 'Этап не найден' };

    await prisma.orderStage.update({
      where: { id: stage.id },
      data: { isCompleted: true, actualEnd: new Date() },
    });

    // Активируем следующий этап
    const nextStage = await prisma.orderStage.findFirst({
      where: { orderId, statusOrder: stage.statusOrder + 1 },
    });
    if (nextStage) {
      await prisma.orderStage.update({
        where: { id: nextStage.id },
        data: { actualStart: new Date() },
      });
    }

    // Меняем статус заказа на следующий
    const nextStatus = ORDER_STATUS_FLOW[stage.statusOrder]; // index = statusOrder, но массив 0-based
    if (nextStatus) {
      await prisma.order.update({
        where: { id: orderId },
        data: { status: nextStatus as any },
      });
    }

    return { completedStage: stage.status, nextStatus };
  },

  /** Прогресс по этапам (выполнено / всего) */
  async getProgress(orderId: string) {
    const total = ORDER_STATUS_FLOW.length;
    const completed = await prisma.orderStage.count({
      where: { orderId, isCompleted: true },
    });
    return { completed, total, percentage: Math.round((completed / total) * 100) };
  },
};
