import { z } from 'zod';

export const createProductionJobSchema = z.object({
  orderId: z.string().uuid(),
  partnerId: z.string().uuid().optional(),
  deadline: z.string().datetime(),
  notes: z.string().optional(),
});

export const updateJobStatusSchema = z.object({
  status: z.enum(['QUEUED', 'ACCEPTED', 'IN_PROGRESS', 'QUALITY_CHECK', 'READY', 'SHIPPED']),
});

export const listJobsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
  partnerId: z.string().uuid().optional(),
  orderId: z.string().uuid().optional(),
});

export const createPartnerSchema = z.object({
  name: z.string().min(1),
  contactPerson: z.string().min(1),
  phone: z.string().min(1),
  email: z.string().email().optional().or(z.literal('')),
  // Учётная запись подрядчика (роль PRODUCTION) для скоупа «только свои задания»
  userId: z.string().uuid().optional(),
});

export const updatePartnerSchema = createPartnerSchema.partial();
