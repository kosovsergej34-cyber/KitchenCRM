import { Router } from 'express';
import { z } from 'zod';
import { auditService } from './service.js';
import { validateParams, validateQuery } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';

const router = Router();

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
  entity: z.string().optional(),
  action: z.string().optional(),
});

router.use(authMiddleware);
router.use(requireRole('OWNER'));

// GET /api/audit — весь журнал
router.get('/', validateQuery(listQuery), asyncHandler(async (req, res) => {
  const r = await auditService.listAll(req.query as any);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

// GET /api/audit/order/:orderId — журнал по заказу
router.get('/order/:orderId', validateParams(z.object({ orderId: z.string().uuid() })), asyncHandler(async (req, res) => {
  sendSuccess(res, await auditService.listByOrder(req.params.orderId));
}));

export default router;
