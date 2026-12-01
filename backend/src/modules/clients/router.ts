import { Router } from 'express';
import { clientService } from './service.js';
import { validateBody, validateQuery, validateParams } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import { z } from 'zod';
import {
  createClientSchema,
  updateClientSchema,
  listClientsQuerySchema,
  createInteractionSchema,
} from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);

// GET /api/clients
router.get(
  '/',
  requireRole('OWNER', 'MANAGER', 'DESIGNER', 'ACCOUNTANT'),
  validateQuery(listClientsQuerySchema),
  asyncHandler(async (req, res) => {
    const result = await clientService.list(req.query as any);
    sendPaginated(res, result.items, result.total, result.page, result.pageSize);
  })
);

// GET /api/clients/:id
router.get(
  '/:id',
  requireRole('OWNER', 'MANAGER', 'DESIGNER', 'ACCOUNTANT'),
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const client = await clientService.getById(req.params.id);
    sendSuccess(res, client);
  })
);

// POST /api/clients
router.post(
  '/',
  requireRole('OWNER', 'MANAGER'),
  validateBody(createClientSchema),
  asyncHandler(async (req, res) => {
    const client = await clientService.create(req.body);
    sendSuccess(res, client, 201);
  })
);

// PATCH /api/clients/:id
router.patch(
  '/:id',
  requireRole('OWNER', 'MANAGER'),
  validateParams(idParam),
  validateBody(updateClientSchema),
  asyncHandler(async (req, res) => {
    const client = await clientService.update(req.params.id, req.body);
    sendSuccess(res, client);
  })
);

// DELETE /api/clients/:id (архивация)
router.delete(
  '/:id',
  requireRole('OWNER'),
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const client = await clientService.archive(req.params.id);
    sendSuccess(res, client);
  })
);

// GET /api/clients/:id/interactions
router.get(
  '/:id/interactions',
  requireRole('OWNER', 'MANAGER', 'DESIGNER', 'ACCOUNTANT'),
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const items = await clientService.listInteractions(req.params.id);
    sendSuccess(res, items);
  })
);

// POST /api/clients/:id/interactions
router.post(
  '/:id/interactions',
  requireRole('OWNER', 'MANAGER'),
  validateParams(idParam),
  validateBody(createInteractionSchema),
  asyncHandler(async (req, res) => {
    const interaction = await clientService.addInteraction(req.params.id, req.body);
    sendSuccess(res, interaction, 201);
  })
);

export default router;
