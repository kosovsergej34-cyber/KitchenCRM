import { z } from 'zod';

export const createMessageSchema = z.object({
  channel: z.enum(['PHONE', 'WHATSAPP', 'TELEGRAM', 'EMAIL', 'AVITO', 'WEBSITE', 'MANUAL']),
  direction: z.enum(['INCOMING', 'OUTGOING']),
  sender: z.string().min(1),
  recipient: z.string().min(1),
  body: z.string().min(1),
  attachments: z.string().optional(),
  clientId: z.string().uuid().optional(),
  orderId: z.string().uuid().optional(),
  deliveryStatus: z.enum(['PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED']).default('PENDING'),
  externalId: z.string().optional(),
});

export const listMessagesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
  channel: z.string().optional(),
  clientId: z.string().uuid().optional(),
  orderId: z.string().uuid().optional(),
  direction: z.string().optional(),
});
