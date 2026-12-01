import { Router } from 'express';
import { z } from 'zod';
import { messageService } from './service.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import { createMessageSchema, listMessagesQuerySchema } from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);
router.use(requireRole('OWNER', 'MANAGER'));

router.get('/', validateQuery(listMessagesQuerySchema), asyncHandler(async (req, res) => {
  const r = await messageService.list(req.query as any);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

router.post('/', validateBody(createMessageSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await messageService.create(req.body), 201);
}));

router.patch('/:id/status', validateParams(idParam), validateBody(z.object({ status: z.string() })), asyncHandler(async (req, res) => {
  sendSuccess(res, await messageService.updateStatus(req.params.id, req.body.status));
}));

export default router;
