import { Router } from 'express';
import { z } from 'zod';
import { deliveryService } from './service.js';
import { validateBody, validateQuery, validateParams } from '../../middleware/validate.js';
import { authMiddleware } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import {
  createDeliverySchema,
  updateDeliveryStatusSchema,
  createInstallationSchema,
  updateInstallationStatusSchema,
  listQuerySchema,
} from './schemas.js';

const idParam = z.object({ id: z.string().uuid() });

const delivery = Router();
const installation = Router();

// ── Доставка ──
delivery.get('/', authMiddleware, validateQuery(listQuerySchema), asyncHandler(async (req, res) => {
  const r = await deliveryService.listDeliveries(req.query as any);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

delivery.post('/', authMiddleware, validateBody(createDeliverySchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await deliveryService.createDelivery(req.body), 201);
}));

delivery.patch('/:id/status', authMiddleware, validateParams(idParam), validateBody(updateDeliveryStatusSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await deliveryService.updateDeliveryStatus(req.params.id, req.body.status));
}));

// ── Монтаж ──
installation.get('/', authMiddleware, validateQuery(listQuerySchema), asyncHandler(async (req, res) => {
  const r = await deliveryService.listInstallations(req.query as any);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

installation.post('/', authMiddleware, validateBody(createInstallationSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await deliveryService.createInstallation(req.body), 201);
}));

installation.patch('/:id/status', authMiddleware, validateParams(idParam), validateBody(updateInstallationStatusSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await deliveryService.updateInstallationStatus(req.params.id, req.body.status, req.body.notes));
}));

export default { delivery, installation };
