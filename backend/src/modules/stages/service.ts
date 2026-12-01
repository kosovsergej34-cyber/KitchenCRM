import prisma from '../../config/prisma.js';
import { ORDER_STATUS_FLOW } from '../../utils/order-status.js';
import { transitionOrder } from '../../services/orderTransitions.js';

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
    // Ручная установка isCompleted ЗАПРЕЩЕНА: завершение этапа идёт
    // только через completeStage() -> state machine (предусловия,
    // синхронный статус заказа). Иначе карточка и этапы разойдутся.
    if (data.isCompleted !== undefined) {
      throw {
        status: 422,
        message: 'Завершение этапа — через POST /stages/:orderId/complete (state machine). Прямое isCompleted запрещено.',
      };
    }
    return prisma.orderStage.update({ where: { id }, data: updateData });
  },

  /** Завершить этап и перейти к следующему (через state machine, в транзакции) */
  async completeStage(orderId: string, status: string) {
    return prisma.$transaction(async (tx) => {
      const stage = await tx.orderStage.findUnique({
        where: { orderId_status: { orderId, status: status as any } },
      });
      if (!stage) throw { status: 404, message: 'Этап не найден' };

      // Статус заказа меняется ПЕРЕД фиксацией этапа:
      // если предусловия не выполнены — транзакция откатится целиком.
      const nextStatus = ORDER_STATUS_FLOW[stage.statusOrder]; // index = statusOrder (0-based массив)
      if (nextStatus) {
        await transitionOrder(tx, orderId, nextStatus);
      }

      await tx.orderStage.update({
        where: { id: stage.id },
        data: { isCompleted: true, actualEnd: new Date() },
      });

      // Активируем следующий этап
      const nextStage = await tx.orderStage.findFirst({
        where: { orderId, statusOrder: stage.statusOrder + 1 },
      });
      if (nextStage) {
        await tx.orderStage.update({
          where: { id: nextStage.id },
          data: { actualStart: new Date() },
        });
      }

      return { completedStage: stage.status, nextStatus };
    });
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
