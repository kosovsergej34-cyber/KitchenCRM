import { Router } from 'express';
import { z } from 'zod';
import { changeService } from './service.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { authMiddleware } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';
import { createChangeRequestSchema, updateChangeRequestSchema } from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });
const listQuery = z.object({ orderId: z.string().uuid().optional(), status: z.string().optional() });

router.use(authMiddleware);

router.get('/', validateQuery(listQuery), asyncHandler(async (req, res) => {
  sendSuccess(res, await changeService.list(req.query as any));
}));

router.post('/', validateBody(createChangeRequestSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await changeService.create(req.body), 201);
}));

router.post('/:id/send-to-client', validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await changeService.sendToClient(req.params.id));
}));

router.post('/:id/decision', validateParams(idParam), validateBody(z.object({ approved: z.boolean(), decision: z.string().optional() })), asyncHandler(async (req, res) => {
  sendSuccess(res, await changeService.clientDecision(req.params.id, req.body.approved, req.body.decision));
}));

router.post('/:id/send-to-production', validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await changeService.sendToProduction(req.params.id));
}));

export default router;
