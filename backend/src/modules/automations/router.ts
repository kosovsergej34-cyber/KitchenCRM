import { Router } from 'express';
import { z } from 'zod';
import { automationService } from './service.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import { createRuleSchema, updateRuleSchema, confirmExecutionSchema } from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });
const listQuery = z.object({
  status: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

router.use(authMiddleware);

// ── Правила ──
router.get('/rules', asyncHandler(async (_req, res) => {
  sendSuccess(res, await automationService.listRules());
}));

router.post('/rules', requireRole('OWNER', 'MANAGER'), validateBody(createRuleSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await automationService.createRule(req.body), 201);
}));

router.patch('/rules/:id', requireRole('OWNER', 'MANAGER'), validateParams(idParam), validateBody(updateRuleSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await automationService.updateRule(req.params.id, req.body));
}));

router.patch('/rules/:id/toggle', requireRole('OWNER', 'MANAGER'), validateParams(idParam), validateBody(z.object({ isActive: z.boolean() })), asyncHandler(async (req, res) => {
  sendSuccess(res, await automationService.toggleRule(req.params.id, req.body.isActive));
}));

// ── Выполнения ──
router.get('/executions', validateQuery(listQuery), asyncHandler(async (req, res) => {
  const r = await automationService.listExecutions(req.query as any);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

// ── Trigger (внутренний API) ──
router.post('/trigger', requireRole('OWNER', 'MANAGER'), validateBody(z.object({
  event: z.string(),
  orderId: z.string().uuid().optional(),
  entityId: z.string().optional(),
})), asyncHandler(async (req, res) => {
  const result = await automationService.triggerEvent(req.body.event, req.body.orderId, req.body.entityId);
  sendSuccess(res, result);
}));

// ── Подтверждение ──
router.post('/executions/:id/confirm', requireRole('OWNER', 'MANAGER'), validateParams(idParam), validateBody(confirmExecutionSchema), asyncHandler(async (req, res) => {
  const userId = req.user!.userId;
  sendSuccess(res, await automationService.confirmExecution(req.params.id, userId, req.body.confirmed));
}));

export default router;
