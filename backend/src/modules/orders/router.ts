import { Router } from 'express';
import { z } from 'zod';
import { orderService } from './service.js';
import { validateBody, validateQuery, validateParams } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import {
  createOrderSchema,
  updateOrderSchema,
  updateOrderStatusSchema,
  listOrdersQuerySchema,
  createOrderItemSchema,
} from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);

// GET /api/orders
router.get(
  '/',
  validateQuery(listOrdersQuerySchema),
  asyncHandler(async (req, res) => {
    const result = await orderService.list(req.query as any);
    sendPaginated(res, result.items, result.total, result.page, result.pageSize);
  })
);

// GET /api/orders/:id
router.get(
  '/:id',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await orderService.getById(req.params.id));
  })
);

// POST /api/orders
router.post(
  '/',
  requireRole('OWNER', 'MANAGER'),
  validateBody(createOrderSchema),
  asyncHandler(async (req, res) => {
    const order = await orderService.create(req.body);
    sendSuccess(res, order, 201);
  })
);

// PATCH /api/orders/:id
router.patch(
  '/:id',
  requireRole('OWNER', 'MANAGER'),
  validateParams(idParam),
  validateBody(updateOrderSchema),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await orderService.update(req.params.id, req.body));
  })
);

// PATCH /api/orders/:id/status
router.patch(
  '/:id/status',
  requireRole('OWNER', 'MANAGER'),
  validateParams(idParam),
  validateBody(updateOrderStatusSchema),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await orderService.updateStatus(req.params.id, req.body.status, req.user?.role));
  })
);

// DELETE /api/orders/:id (отмена — без физического удаления)
router.delete(
  '/:id',
  requireRole('OWNER', 'MANAGER'),
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    await orderService.cancel(req.params.id, req.user?.userId);
    sendSuccess(res, { deleted: true });
  })
);

// GET /api/orders/:id/items
router.get(
  '/:id/items',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await orderService.listItems(req.params.id));
  })
);

// POST /api/orders/:id/items
router.post(
  '/:id/items',
  requireRole('OWNER', 'MANAGER'),
  validateParams(idParam),
  validateBody(createOrderItemSchema),
  asyncHandler(async (req, res) => {
    const item = await orderService.addItem(req.params.id, req.body);
    sendSuccess(res, item, 201);
  })
);

export default router;
