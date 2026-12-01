import { z } from 'zod';

export const createPurchaseSchema = z.object({
  orderId: z.string().uuid().optional(),
  supplierId: z.string().uuid().optional(),
  notes: z.string().optional(),
  items: z.array(z.object({
    name: z.string().min(1),
    materialCode: z.string().optional(),
    quantity: z.number().min(0.01),
    unit: z.string().min(1),
    unitPrice: z.number().min(0).default(0),
    notes: z.string().optional(),
  })).min(1, 'Добавьте хотя бы одну позицию'),
});

export const updatePurchaseStatusSchema = z.object({
  status: z.enum(['DRAFT', 'APPROVED', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED', 'CANCELLED']),
});

export const createDeliverySchema = z.object({
  items: z.array(z.object({
    purchaseItemId: z.string().uuid(),
    receivedQuantity: z.number().min(0.01),
    note: z.string().optional(),
  })).min(1, 'Добавьте хотя бы одну строку поступления'),
  notes: z.string().optional(),
});

export const updateDeliverySchema = z.object({
  status: z.enum(['PENDING', 'RECEIVED', 'CHECKED', 'REJECTED']),
  notes: z.string().optional(),
}).partial();

export const createSupplierSchema = z.object({
  name: z.string().min(1),
  contactPerson: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  inn: z.string().optional(),
});

export const listPurchasesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
  orderId: z.string().uuid().optional(),
  supplierId: z.string().uuid().optional(),
});
