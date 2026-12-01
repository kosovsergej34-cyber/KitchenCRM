import { Router } from 'express';
import { z } from 'zod';
import { warrantyService } from './service.js';
import { validateBody, validateQuery, validateParams } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import {
  createWarrantySchema,
  createClaimSchema,
  updateClaimStatusSchema,
  listWarrantiesQuerySchema,
} from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);

router.get('/', requireRole('OWNER', 'MANAGER', 'INSTALLER'), validateQuery(listWarrantiesQuerySchema), asyncHandler(async (req, res) => {
  const r = await warrantyService.list(req.query as any);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

router.get('/:id', requireRole('OWNER', 'MANAGER', 'INSTALLER'), validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await warrantyService.getById(req.params.id));
}));

router.post('/', requireRole('OWNER', 'MANAGER'), validateBody(createWarrantySchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await warrantyService.create(req.body), 201);
}));

router.post('/:id/claims', requireRole('OWNER', 'MANAGER'), validateParams(idParam), validateBody(createClaimSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await warrantyService.createClaim(req.params.id, req.body.description), 201);
}));

router.patch('/claims/:id', requireRole('OWNER', 'MANAGER'), validateParams(idParam), validateBody(updateClaimStatusSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await warrantyService.updateClaim(req.params.id, req.body.status));
}));

export default router;
