import { z } from 'zod';

export const createOrderSchema = z.object({
  clientId: z.string().uuid(),
  managerId: z.string().uuid().optional(),
});

export const updateOrderSchema = z.object({
  clientId: z.string().uuid().optional(),
  managerId: z.string().uuid().optional().nullable(),
  totalAmount: z.number().optional(),
}).partial();

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    'CREATED', 'MEASURED', 'DESIGNED', 'CALCULATED', 'CONTRACTED',
    'PRODUCTION', 'DELIVERY', 'INSTALLATION', 'COMPLETED', 'WARRANTY', 'CLOSED',
  ]),
});

export const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
  clientId: z.string().uuid().optional(),
  managerId: z.string().uuid().optional(),
  search: z.string().optional(),
});

export const createOrderItemSchema = z.object({
  name: z.string().min(1),
  specification: z.record(z.unknown()),
  quantity: z.number().int().min(1).default(1),
  unitPrice: z.number().min(0),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
