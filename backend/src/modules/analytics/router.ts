import { Router } from 'express';
import { analyticsService } from './service.js';
import { validateQuery } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';
import { analyticsQuerySchema } from './schemas.js';

const router = Router();

router.use(authMiddleware);
router.use(requireRole('OWNER', 'MANAGER', 'ACCOUNTANT'));

router.get('/sales', validateQuery(analyticsQuerySchema), asyncHandler(async (req, res) => {
  const q = req.query as any;
  sendSuccess(res, await analyticsService.sales(q.from, q.to));
}));

router.get('/finance', validateQuery(analyticsQuerySchema), asyncHandler(async (req, res) => {
  const q = req.query as any;
  sendSuccess(res, await analyticsService.finance(q.from, q.to));
}));

router.get('/production', asyncHandler(async (_req, res) => {
  sendSuccess(res, await analyticsService.production());
}));

router.get('/clients', validateQuery(analyticsQuerySchema), asyncHandler(async (req, res) => {
  const q = req.query as any;
  sendSuccess(res, await analyticsService.clients(q.from, q.to));
}));

router.get('/dashboard', validateQuery(analyticsQuerySchema), asyncHandler(async (req, res) => {
  const q = req.query as any;
  sendSuccess(res, await analyticsService.dashboard(q.from, q.to));
}));

export default router;
