import { Router } from 'express';
import { z } from 'zod';
import { financeService } from './service.js';
import { validateBody, validateQuery, validateParams } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import {
  createPaymentSchema,
  updatePaymentSchema,
  createInvoiceSchema,
  listPaymentsQuerySchema,
  financeSummaryQuerySchema,
} from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });
const listInvoicesQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  orderId: z.string().uuid().optional(),
  status: z.string().optional(),
});

router.use(authMiddleware);

// ── Платежи ──
router.get('/payments', validateQuery(listPaymentsQuerySchema), asyncHandler(async (req, res) => {
  const r = await financeService.listPayments(req.query as any);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

router.post('/payments', requireRole('OWNER', 'MANAGER', 'ACCOUNTANT'), validateBody(createPaymentSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await financeService.createPayment(req.body), 201);
}));

router.patch('/payments/:id', requireRole('OWNER', 'MANAGER', 'ACCOUNTANT'), validateParams(idParam), validateBody(updatePaymentSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await financeService.updatePayment(req.params.id, req.body));
}));

// ── Счета ──
router.get('/invoices', validateQuery(listInvoicesQuery), asyncHandler(async (req, res) => {
  const r = await financeService.listInvoices(req.query as any);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

router.post('/invoices', requireRole('OWNER', 'MANAGER', 'ACCOUNTANT'), validateBody(createInvoiceSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await financeService.createInvoice(req.body), 201);
}));

// ── Сводка ──
router.get('/summary', validateQuery(financeSummaryQuerySchema), asyncHandler(async (req, res) => {
  const q = req.query as any;
  sendSuccess(res, await financeService.summary(q.from, q.to));
}));

export default router;
