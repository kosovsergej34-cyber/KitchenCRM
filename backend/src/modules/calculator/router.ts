import { Router } from 'express';
import { z } from 'zod';
import { calculatorService } from './service.js';
import { validateBody, validateQuery, validateParams } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import {
  createCalculationSchema,
  listCalculationsQuerySchema,
  updateBreakdownSchema,
  createPriceItemSchema,
  updatePriceItemSchema,
  listPriceItemsQuerySchema,
} from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);

// ── Прейскурант (ДО /:id, чтобы не перехватывался) ──
router.get('/price-items', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'ACCOUNTANT'), validateQuery(listPriceItemsQuerySchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await calculatorService.listPriceItems(req.query as any));
}));

router.post('/price-items', requireRole('OWNER'), validateBody(createPriceItemSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await calculatorService.createPriceItem(req.body), 201);
}));

router.patch('/price-items/:id', requireRole('OWNER'), validateParams(idParam), validateBody(updatePriceItemSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await calculatorService.updatePriceItem(req.params.id, req.body));
}));

// ── Расчёты ──
router.get('/', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'ACCOUNTANT'), validateQuery(listCalculationsQuerySchema), asyncHandler(async (req, res) => {
  const r = await calculatorService.list(req.query as any);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

router.get('/:id', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'ACCOUNTANT'), validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await calculatorService.getById(req.params.id));
}));

router.post('/', requireRole('OWNER'), validateBody(createCalculationSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await calculatorService.create(req.body), 201);
}));

router.patch('/:id/breakdown', requireRole('OWNER'), validateParams(idParam), validateBody(updateBreakdownSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await calculatorService.updateBreakdown(req.params.id, req.body.breakdown, req.body.margin));
}));

router.post('/:id/finalize', requireRole('OWNER'), validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await calculatorService.finalize(req.params.id));
}));

export default router;
