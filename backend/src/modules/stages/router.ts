import { Router } from 'express';
import { z } from 'zod';
import { stageService } from './service.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';
import { updateStageSchema } from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);

// GET /api/stages/:orderId — все этапы заказа
router.get('/:orderId', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'MEASURER', 'INSTALLER', 'ACCOUNTANT', 'PRODUCTION'), validateParams(z.object({ orderId: z.string().uuid() })), asyncHandler(async (req, res) => {
  sendSuccess(res, await stageService.listByOrder(req.params.orderId));
}));

// POST /api/stages/:orderId/init — инициализировать 20 этапов
router.post('/:orderId/init', requireRole('OWNER', 'MANAGER'), validateParams(z.object({ orderId: z.string().uuid() })), asyncHandler(async (req, res) => {
  await stageService.initStages(req.params.orderId);
  sendSuccess(res, await stageService.listByOrder(req.params.orderId), 201);
}));

// GET /api/stages/:orderId/progress — прогресс
router.get('/:orderId/progress', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'MEASURER', 'INSTALLER', 'ACCOUNTANT', 'PRODUCTION'), validateParams(z.object({ orderId: z.string().uuid() })), asyncHandler(async (req, res) => {
  sendSuccess(res, await stageService.getProgress(req.params.orderId));
}));

// PATCH /api/stages/:id — обновить этап
router.patch('/:id', requireRole('OWNER', 'MANAGER'), validateParams(idParam), validateBody(updateStageSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await stageService.update(req.params.id, req.body));
}));

// POST /api/stages/:orderId/complete — завершить этап и перейти к следующему
router.post('/:orderId/complete', requireRole('OWNER', 'MANAGER'), validateParams(z.object({ orderId: z.string().uuid() })), validateBody(z.object({ status: z.string() })), asyncHandler(async (req, res) => {
  sendSuccess(res, await stageService.completeStage(req.params.orderId, req.body.status));
}));

export default router;
