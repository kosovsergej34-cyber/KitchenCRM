import { Router } from 'express';
import { z } from 'zod';
import { designService } from './service.js';
import { validateBody, validateQuery, validateParams } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import { createDesignSchema, listDesignsQuerySchema, updateDesignStatusSchema } from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);

router.get('/', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'MEASURER', 'PRODUCTION'), validateQuery(listDesignsQuerySchema), asyncHandler(async (req, res) => {
  const r = await designService.list(req.query as any);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

router.get('/:id', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'MEASURER', 'PRODUCTION'), validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await designService.getById(req.params.id));
}));

router.post('/', requireRole('OWNER', 'MANAGER', 'DESIGNER'), validateBody(createDesignSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await designService.create(req.body), 201);
}));

router.post('/:id/versions', requireRole('OWNER', 'MANAGER', 'DESIGNER'), validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await designService.createVersion(req.params.id, req.body?.layoutData), 201);
}));

router.patch('/:id/status', requireRole('OWNER', 'MANAGER', 'DESIGNER'), validateParams(idParam), validateBody(updateDesignStatusSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await designService.updateStatus(req.params.id, req.body.status));
}));

router.post('/:id/files', requireRole('OWNER', 'MANAGER', 'DESIGNER'), validateParams(idParam), asyncHandler(async (req, res) => {
  const fileUrl = req.body?.fileUrl;
  if (!fileUrl) throw { status: 400, message: 'Укажите fileUrl' };
  sendSuccess(res, await designService.setFileUrl(req.params.id, fileUrl));
}));

export default router;
