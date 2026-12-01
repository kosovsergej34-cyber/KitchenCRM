import { z } from 'zod';

export const createRuleSchema = z.object({
  name: z.string().min(1),
  event: z.enum([
    'NEW_REQUEST', 'REQUEST_NO_RESPONSE', 'MEASUREMENT_SCHEDULED', 'MEASUREMENT_DONE',
    'DESIGN_APPROVED', 'CONTRACT_SIGNED', 'PREPAYMENT_RECEIVED', 'PRODUCTION_SENT',
    'PRODUCTION_DEADLINE', 'DEFECT_FOUND', 'INSTALLATION_DONE', 'ORDER_CLOSED',
  ]),
  actionType: z.enum([
    'CREATE_CLIENT', 'CREATE_REMINDER', 'ADD_TO_CALENDAR', 'CREATE_TASK',
    'CREATE_FINAL_ESTIMATE', 'FIX_OBLIGATIONS', 'UPDATE_PAYMENT_STATUS',
    'CREATE_DEADLINE', 'SEND_REMINDER', 'CREATE_REPAIR_TASK',
    'CREATE_DELIVERY_DOCS', 'START_WARRANTY',
  ]),
  condition: z.string().optional(),
  requireConfirm: z.boolean().default(false),
  isActive: z.boolean().default(true),
  maxRetries: z.number().int().min(0).max(10).default(3),
});

export const updateRuleSchema = z.object({
  name: z.string().optional(),
  condition: z.string().optional(),
  requireConfirm: z.boolean().optional(),
  isActive: z.boolean().optional(),
  maxRetries: z.number().int().min(0).max(10).optional(),
}).partial();

export const confirmExecutionSchema = z.object({
  confirmed: z.boolean(),
});

export const EVENT_ACTION_MAP: Record<string, string[]> = {
  NEW_REQUEST: ['CREATE_CLIENT'],
  REQUEST_NO_RESPONSE: ['CREATE_REMINDER'],
  MEASUREMENT_SCHEDULED: ['ADD_TO_CALENDAR'],
  MEASUREMENT_DONE: ['CREATE_TASK'],
  DESIGN_APPROVED: ['CREATE_FINAL_ESTIMATE'],
  CONTRACT_SIGNED: ['FIX_OBLIGATIONS'],
  PREPAYMENT_RECEIVED: ['UPDATE_PAYMENT_STATUS'],
  PRODUCTION_SENT: ['CREATE_DEADLINE'],
  PRODUCTION_DEADLINE: ['SEND_REMINDER'],
  DEFECT_FOUND: ['CREATE_REPAIR_TASK'],
  INSTALLATION_DONE: ['CREATE_DELIVERY_DOCS'],
  ORDER_CLOSED: ['START_WARRANTY'],
};

export const EVENTS_REQUIRING_CONFIRM = new Set([
  'PRODUCTION_DEADLINE', 'INSTALLATION_DONE', 'ORDER_CLOSED',
]);
