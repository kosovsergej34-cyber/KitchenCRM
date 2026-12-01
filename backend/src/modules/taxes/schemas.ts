import { z } from 'zod';

export const createReceiptSchema = z.object({
  orderId: z.string().uuid().optional(),
  amount: z.number().min(0.01),
  receivedAt: z.string().datetime(),
  serviceName: z.string().min(1, 'Укажите наименование услуги'),
});

export const updateReceiptSchema = z.object({
  status: z.enum(['NOT_FORMED', 'FORMED', 'SENT_TO_CLIENT', 'REJECTED']).optional(),
  receiptNumber: z.string().optional(),
  receiptUrl: z.string().optional(),
  sentToClientAt: z.string().datetime().optional(),
}).partial();
