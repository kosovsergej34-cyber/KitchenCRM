import { Router } from 'express';
import { z } from 'zod';
import { costService } from './service.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';
import { createCostSchema, updateCostSchema } from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);
router.use(requireRole('OWNER', 'ACCOUNTANT'));

// GET /api/costs/:orderId — список статей себестоимости
router.get('/:orderId', validateParams(z.object({ orderId: z.string().uuid() })), asyncHandler(async (req, res) => {
  sendSuccess(res, await costService.listByOrder(req.params.orderId));
}));

// GET /api/costs/:orderId/summary — сводка план/факт + прибыль
router.get('/:orderId/summary', validateParams(z.object({ orderId: z.string().uuid() })), asyncHandler(async (req, res) => {
  sendSuccess(res, await costService.getSummary(req.params.orderId));
}));

// POST /api/costs — добавить статью
router.post('/', validateBody(createCostSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await costService.create(req.body), 201);
}));

// PATCH /api/costs/:id — обновить
router.patch('/:id', validateParams(idParam), validateBody(updateCostSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await costService.update(req.params.id, req.body));
}));

// DELETE /api/costs/:id
router.delete('/:id', requireRole('OWNER'), validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await costService.delete(req.params.id));
}));

export default router;
