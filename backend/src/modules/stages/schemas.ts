import { z } from 'zod';
import { ORDER_STATUS_FLOW } from '../../utils/order-status.js';

// strict: неизвестные поля (в т.ч. isCompleted) -> 400, а не тихий отброс.
// Завершение этапа — только POST /stages/:orderId/complete (state machine).
export const updateStageSchema = z.strictObject({
  plannedStart: z.string().datetime().optional(),
  plannedEnd: z.string().datetime().optional(),
  actualStart: z.string().datetime().optional(),
  actualEnd: z.string().datetime().optional(),
  responsibleId: z.string().uuid().optional().nullable(),
  notes: z.string().optional(),
});

export const initStagesSchema = z.object({
  orderId: z.string().uuid(),
});

export const ORDER_STATUSES = ORDER_STATUS_FLOW;
