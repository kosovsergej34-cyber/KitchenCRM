import { z } from 'zod';

export const generateDocumentSchema = z.object({
  orderId: z.string().uuid(),
  type: z.enum(['CONTRACT', 'SPECIFICATION', 'ACT', 'INVOICE', 'WARRANTY_CERTIFICATE']),
});

export const updateDocStatusSchema = z.object({
  status: z.enum(['DRAFT', 'SENT', 'SIGNED', 'ARCHIVED']),
  signedAt: z.string().datetime().optional(),
});

export const listDocumentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  orderId: z.string().uuid().optional(),
  type: z.string().optional(),
  status: z.string().optional(),
});
