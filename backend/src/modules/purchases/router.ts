import { Router } from 'express';
import { z } from 'zod';
import { purchaseService } from './service.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import {
  createPurchaseSchema,
  updatePurchaseStatusSchema,
  createDeliverySchema,
  updateDeliverySchema,
  createSupplierSchema,
  listPurchasesQuerySchema,
} from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);

// ── Заявки на закупку ──
router.get('/', validateQuery(listPurchasesQuerySchema), asyncHandler(async (req, res) => {
  const r = await purchaseService.list(req.query as any);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

router.get('/:id', validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await purchaseService.getById(req.params.id));
}));

router.post('/', requireRole('OWNER', 'MANAGER'), validateBody(createPurchaseSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await purchaseService.create(req.body), 201);
}));

router.patch('/:id/status', validateParams(idParam), validateBody(updatePurchaseStatusSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await purchaseService.updateStatus(req.params.id, req.body.status, req.user?.userId));
}));

// ── Поступления со строками ──
router.post('/:id/deliveries', validateParams(idParam), validateBody(createDeliverySchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await purchaseService.addDelivery(req.params.id, req.body.items, req.body.notes), 201);
}));

router.patch('/deliveries/:id', validateParams(idParam), validateBody(updateDeliverySchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await purchaseService.updateDelivery(req.params.id, req.body));
}));

// ── Поставщики ──
router.get('/suppliers/list', asyncHandler(async (_req, res) => {
  sendSuccess(res, await purchaseService.listSuppliers());
}));

router.post('/suppliers', validateBody(createSupplierSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await purchaseService.createSupplier(req.body), 201);
}));

router.patch('/suppliers/:id', validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await purchaseService.updateSupplier(req.params.id, req.body));
}));

export default router;
