import { Router } from 'express';
import { z } from 'zod';
import { taxService } from './service.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';
import { createReceiptSchema, updateReceiptSchema } from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });
const listQuery = z.object({ orderId: z.string().uuid().optional(), status: z.string().optional() });
const summaryQuery = z.object({ from: z.string().datetime().optional(), to: z.string().datetime().optional() });

router.use(authMiddleware);

router.get('/', validateQuery(listQuery), asyncHandler(async (req, res) => {
  sendSuccess(res, await taxService.list(req.query as any));
}));

router.get('/summary', validateQuery(summaryQuery), asyncHandler(async (req, res) => {
  const q = req.query as any;
  sendSuccess(res, await taxService.summary(q.from, q.to));
}));

router.post('/', requireRole('OWNER', 'ACCOUNTANT'), validateBody(createReceiptSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await taxService.create(req.body), 201);
}));

router.patch('/:id', requireRole('OWNER', 'ACCOUNTANT'), validateParams(idParam), validateBody(updateReceiptSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await taxService.update(req.params.id, req.body));
}));

export default router;
