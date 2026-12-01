import { Router } from 'express';
import { z } from 'zod';
import { productionService } from './service.js';
import { validateBody, validateQuery, validateParams } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import {
  createProductionJobSchema,
  updateJobStatusSchema,
  listJobsQuerySchema,
  createPartnerSchema,
  updatePartnerSchema,
} from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);

// ── Задания ──
router.get('/jobs', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'ACCOUNTANT', 'PRODUCTION'), validateQuery(listJobsQuerySchema), asyncHandler(async (req, res) => {
  const r = await productionService.listJobs(req.query as any, req.user);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

router.get('/jobs/:id', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'ACCOUNTANT', 'PRODUCTION'), validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await productionService.getJob(req.params.id, req.user));
}));

router.post('/jobs', requireRole('OWNER', 'MANAGER'), validateBody(createProductionJobSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await productionService.createJob(req.body), 201);
}));

router.patch('/jobs/:id/status', requireRole('OWNER', 'MANAGER', 'PRODUCTION'), validateParams(idParam), validateBody(updateJobStatusSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await productionService.updateJobStatus(req.params.id, req.body.status, req.user));
}));

// ── Партнёры ──
router.get('/partners', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'ACCOUNTANT'), asyncHandler(async (_req, res) => {
  sendSuccess(res, await productionService.listPartners());
}));

router.post('/partners', requireRole('OWNER', 'MANAGER'), validateBody(createPartnerSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await productionService.createPartner(req.body), 201);
}));

router.patch('/partners/:id', requireRole('OWNER', 'MANAGER'), validateParams(idParam), validateBody(updatePartnerSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await productionService.updatePartner(req.params.id, req.body));
}));

export default router;
