import { z } from 'zod';

export const createPaymentSchema = z.object({
  orderId: z.string().uuid(),
  amount: z.number().min(0.01),
  type: z.enum(['PREPAYMENT', 'MILESTONE', 'FINAL', 'REFUND']),
  method: z.enum(['CASH', 'CARD', 'TRANSFER']),
  paidAt: z.string().datetime().optional(),
});

export const updatePaymentSchema = z.object({
  status: z.enum(['PENDING', 'COMPLETED', 'FAILED']).optional(),
  paidAt: z.string().datetime().optional(),
}).partial();

export const createInvoiceSchema = z.object({
  orderId: z.string().uuid(),
  amount: z.number().min(0.01),
  dueDate: z.string().datetime(),
});

export const listPaymentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  orderId: z.string().uuid().optional(),
  status: z.string().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export const financeSummaryQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});
