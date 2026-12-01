import { Router } from 'express';
import { z } from 'zod';
import { consentService } from './service.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';

const router = Router();
const listQuery = z.object({ clientId: z.string().uuid().optional(), status: z.string().optional() });
const giveSchema = z.object({ clientId: z.string().uuid(), version: z.string().min(1) });

router.use(authMiddleware);

router.get('/', validateQuery(listQuery), asyncHandler(async (req, res) => {
  sendSuccess(res, await consentService.list(req.query as any));
}));

router.post('/give', requireRole('OWNER'), validateBody(giveSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await consentService.give(req.body.clientId, req.body.version, req.ip), 201);
}));

router.post('/withdraw', requireRole('OWNER'), validateBody(z.object({ clientId: z.string().uuid() })), asyncHandler(async (req, res) => {
  sendSuccess(res, await consentService.withdraw(req.body.clientId));
}));

router.get('/check/:clientId', validateParams(z.object({ clientId: z.string().uuid() })), asyncHandler(async (req, res) => {
  sendSuccess(res, await consentService.checkActive(req.params.clientId));
}));

export default router;
