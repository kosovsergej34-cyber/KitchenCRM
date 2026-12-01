import prisma from '../../config/prisma.js';
import { EVENTS_REQUIRING_CONFIRM } from './schemas.js';

export const automationService = {
  async listRules() {
    return prisma.automationRule.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { executions: true } } },
    });
  },

  async createRule(data: {
    name: string;
    event: string;
    actionType: string;
    condition?: string;
    requireConfirm: boolean;
    isActive: boolean;
    maxRetries: number;
  }) {
    // Если событие требует подтверждения — ставим requireConfirm автоматически
    const requireConfirm = data.requireConfirm || EVENTS_REQUIRING_CONFIRM.has(data.event);
    return prisma.automationRule.create({
      data: {
        name: data.name,
        event: data.event as any,
        actionType: data.actionType as any,
        condition: data.condition || null,
        requireConfirm,
        isActive: data.isActive,
        maxRetries: data.maxRetries,
        status: 'ACTIVE',
      },
    });
  },

  async updateRule(id: string, data: Record<string, unknown>) {
    return prisma.automationRule.update({ where: { id }, data });
  },

  async toggleRule(id: string, isActive: boolean) {
    return prisma.automationRule.update({
      where: { id },
      data: { isActive, status: isActive ? 'ACTIVE' : 'DISABLED' },
    });
  },

  /** Trigger event — создаёт выполнения для всех активных правил */
  async triggerEvent(event: string, orderId?: string, entityId?: string) {
    const rules = await prisma.automationRule.findMany({
      where: { event: event as any, isActive: true, status: { not: 'ERROR' } },
    });

    const executions = [];
    for (const rule of rules) {
      // Защита от повторного выполнения
      if (orderId) {
        const existing = await prisma.automationExecution.findFirst({
          where: { ruleId: rule.id, orderId, status: { in: ['SUCCESS', 'RUNNING', 'AWAITING_CONFIRM'] } },
        });
        if (existing) {
          executions.push({ ruleId: rule.id, status: 'SKIPPED', reason: 'Already executed' });
          continue;
        }
      }

      const status = rule.requireConfirm ? 'AWAITING_CONFIRM' : 'PENDING';
      const execution = await prisma.automationExecution.create({
        data: {
          ruleId: rule.id,
          orderId: orderId || null,
          entityId: entityId || null,
          status: status as any,
        },
      });

      if (!rule.requireConfirm) {
        // Пытаемся выполнить сразу
        await this.runExecution(execution.id);
      }

      executions.push({ ruleId: rule.id, executionId: execution.id, status });
    }
    return executions;
  },

  /** Выполнение правила с повторными попытками */
  async runExecution(executionId: string) {
    const execution = await prisma.automationExecution.findUnique({
      where: { id: executionId },
      include: { rule: true },
    });
    if (!execution || !execution.rule) return;

    await prisma.automationExecution.update({
      where: { id: executionId },
      data: { status: 'RUNNING', attempt: execution.attempt + 1 },
    });

    try {
      // Выполняем действие
      const result = await this.executeAction(execution.rule.actionType, execution.orderId || undefined, execution.entityId || undefined);

      await prisma.automationExecution.update({
        where: { id: executionId },
        data: { status: 'SUCCESS', result: JSON.stringify(result), completedAt: new Date() },
      });

      await prisma.automationRule.update({
        where: { id: execution.ruleId },
        data: { lastRunAt: new Date(), lastError: null, retryCount: 0 },
      });
    } catch (error: any) {
      const attempt = execution.attempt + 1;
      const rule = execution.rule;

      if (attempt < rule.maxRetries) {
        // Повторная попытка
        await prisma.automationExecution.update({
          where: { id: executionId },
          data: { status: 'PENDING', error: error.message },
        });
        await prisma.automationRule.update({
          where: { id: rule.id },
          data: { retryCount: attempt },
        });
        // В реальной системе — отложенный retry через очередь
      } else {
        // Исчерпаны попытки
        await prisma.automationExecution.update({
          where: { id: executionId },
          data: { status: 'FAILED', error: error.message },
        });
        await prisma.automationRule.update({
          where: { id: rule.id },
          data: { lastError: error.message, status: 'ERROR' },
        });
      }
    }
  },

  /** Конкретные действия автоматизации */
  async executeAction(actionType: string, orderId?: string, entityId?: string) {
    switch (actionType) {
      case 'CREATE_CLIENT':
        // Создаём клиента на основе данных заявки
        // entityId должен содержать телефон клиента (минимум 10 цифр)
        if (entityId && entityId.replace(/\D/g, '').length >= 10) {
          const phone = entityId.replace(/\D/g, '').replace(/^8/, '7');
          const existing = await prisma.client.findUnique({ where: { phone } });
          if (!existing) {
            await prisma.client.create({
              data: {
                firstName: 'Новый',
                lastName: 'Клиент',
                phone,
                status: 'NEW',
                source: 'OTHER',
              },
            });
            return { action: 'client_created', phone };
          }
          return { action: 'client_exists', phone };
        }
        return { action: 'create_client_skipped' };

      case 'CREATE_REMINDER':
        if (orderId) {
          await prisma.calendarEvent.create({
            data: {
              type: 'REMINDER',
              title: 'Напоминание: заявка без ответа',
              orderId,
              startAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // +24ч
            },
          });
        }
        return { action: 'reminder_created' };

      case 'ADD_TO_CALENDAR':
        if (orderId) {
          await prisma.calendarEvent.create({
            data: {
              type: 'MEASUREMENT',
              title: 'Замер',
              orderId,
              startAt: new Date(),
            },
          });
        }
        return { action: 'calendar_event_created' };

      case 'CREATE_TASK':
        // Создаём задачу в календаре для дизайнера
        if (orderId) {
          const order = await prisma.order.findUnique({
            where: { id: orderId },
            select: { id: true, number: true, managerId: true },
          });
          if (order) {
            await prisma.calendarEvent.create({
              data: {
                type: 'DESIGN_REVIEW',
                title: `Проектирование: ${order.number}`,
                orderId,
                startAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
                assignedTo: order.managerId,
              },
            });
          }
        }
        return { action: 'task_created', orderId };

      case 'CREATE_FINAL_ESTIMATE':
        // Создаём финальный расчёт на основе последней версии проекта
        if (orderId) {
          const design = await prisma.designProject.findFirst({
            where: { orderId, status: 'APPROVED' },
            orderBy: { version: 'desc' },
          });
          if (design) {
            await prisma.calculation.create({
              data: {
                orderId,
                designId: design.id,
                version: 1,
                status: 'FINAL',
                totalCost: 0,
              },
            });
          }
        }
        return { action: 'final_estimate_created', orderId };

      case 'FIX_OBLIGATIONS':
        // Фиксируем обязательства — создаём запись в audit log
        if (orderId) {
          const order = await prisma.order.findUnique({
            where: { id: orderId },
            select: { id: true, number: true, totalAmount: true, paidAmount: true },
          });
          if (order) {
            await prisma.auditLog.create({
              data: {
                orderId,
                action: 'CREATE',
                entity: 'obligations',
                entityId: order.id,
                description: `Обязательства зафиксированы: заказ ${order.number}, сумма ${order.totalAmount}`,
              },
            });
          }
        }
        return { action: 'obligations_fixed', orderId };

      case 'UPDATE_PAYMENT_STATUS':
        if (orderId) {
          const payments = await prisma.payment.findMany({
            where: { orderId, status: 'COMPLETED' },
          });
          const total = payments.reduce((s, p) => s + Number(p.amount), 0);
          await prisma.order.update({
            where: { id: orderId },
            data: { paidAmount: total },
          });
        }
        return { action: 'payment_status_updated' };

      case 'CREATE_DEADLINE':
        if (orderId) {
          await prisma.calendarEvent.create({
            data: {
              type: 'PRODUCTION_DEADLINE',
              title: 'Контрольный срок производства',
              orderId,
              startAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // +14 дней
            },
          });
        }
        return { action: 'deadline_created' };

      case 'SEND_REMINDER':
        // Создаём напоминание в календаре + сообщение
        if (orderId) {
          await prisma.calendarEvent.create({
            data: {
              type: 'REMINDER',
              title: 'Напоминание: срок производства приближается',
              orderId,
              startAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            },
          });
          const order = await prisma.order.findUnique({
            where: { id: orderId },
            select: { id: true, number: true, clientId: true },
          });
          if (order) {
            await prisma.messageLog.create({
              data: {
                channel: 'MANUAL',
                direction: 'OUTGOING',
                sender: 'system',
                recipient: 'manager',
                body: `Напоминание: срок производства по заказу ${order.number} приближается`,
                orderId,
                clientId: order.clientId,
                deliveryStatus: 'SENT',
              },
            });
          }
        }
        return { action: 'reminder_sent', orderId };

      case 'CREATE_REPAIR_TASK':
        // Создаём запись о дефекте и задачу на устранение
        if (orderId) {
          await prisma.calendarEvent.create({
            data: {
              type: 'OTHER',
              title: 'Устранение дефекта',
              orderId,
              startAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
            },
          });
          await prisma.auditLog.create({
            data: {
              orderId,
              action: 'CREATE',
              entity: 'repair_task',
              description: 'Создана задача на устранение дефекта',
            },
          });
        }
        return { action: 'repair_task_created', orderId };

      case 'CREATE_DELIVERY_DOCS':
        // Создаём пакет документов сдачи (акт приёмки)
        if (orderId) {
          const yearStart = new Date(new Date().getFullYear(), 0, 1);
          const seq = await prisma.document.count({ where: { createdAt: { gte: yearStart } } });
          const { generateDocNumber } = await import('../../utils/helpers.js');
          await prisma.document.create({
            data: {
              orderId,
              type: 'ACT',
              number: generateDocNumber('ACT', seq + 1),
              status: 'DRAFT',
            },
          });
        }
        return { action: 'delivery_docs_created', orderId };

      case 'START_WARRANTY':
        if (orderId) {
          const order = await prisma.order.findUnique({ where: { id: orderId } });
          if (order) {
            const start = new Date();
            const end = new Date(start);
            end.setMonth(end.getMonth() + 24);
            await prisma.warranty.create({
              data: {
                orderId,
                startDate: start,
                durationMonths: 24,
                endDate: end,
                status: 'ACTIVE',
              },
            });
          }
        }
        return { action: 'warranty_started' };

      default:
        return { action: 'unknown' };
    }
  },

  /** Ручное подтверждение выполнения */
  async confirmExecution(executionId: string, userId: string, confirmed: boolean) {
    const execution = await prisma.automationExecution.findUnique({
      where: { id: executionId },
      include: { rule: true },
    });
    if (!execution) throw { status: 404, message: 'Выполнение не найдено' };
    if (execution.status !== 'AWAITING_CONFIRM') {
      throw { status: 400, message: 'Выполнение не ожидает подтверждения' };
    }

    if (confirmed) {
      await prisma.automationExecution.update({
        where: { id: executionId },
        data: { confirmedBy: userId, confirmedAt: new Date() },
      });
      await this.runExecution(executionId);
    } else {
      await prisma.automationExecution.update({
        where: { id: executionId },
        data: { status: 'SKIPPED', confirmedBy: userId, confirmedAt: new Date(), result: 'Rejected by user' },
      });
    }
    return { confirmed };
  },

  async listExecutions(query: { status?: string; page?: number; pageSize?: number }) {
    const page = query.page || 1;
    const pageSize = query.pageSize || 50;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (query.status) where.status = query.status;
    const [items, total] = await Promise.all([
      prisma.automationExecution.findMany({
        where, skip, take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: { rule: { select: { name: true, event: true, actionType: true } } },
      }),
      prisma.automationExecution.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },
};
