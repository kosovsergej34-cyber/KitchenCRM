import { Router } from 'express';
import { z } from 'zod';
import { discrepancyService } from './service.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';
import { createDiscrepancySchema, updateDiscrepancySchema } from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });
const listQuery = z.object({ status: z.string().optional(), type: z.string().optional() });

router.use(authMiddleware);
router.use(requireRole('OWNER', 'MANAGER', 'PRODUCTION'));

// GET /api/discrepancies — все расхождения (с фильтром)
router.get('/', validateQuery(listQuery), asyncHandler(async (req, res) => {
  sendSuccess(res, await discrepancyService.listAll(req.query as any));
}));

// GET /api/discrepancies/job/:jobId — расхождения по заданию
router.get('/job/:jobId', validateParams(z.object({ jobId: z.string().uuid() })), asyncHandler(async (req, res) => {
  sendSuccess(res, await discrepancyService.listByJob(req.params.jobId));
}));

// GET /api/discrepancies/job/:jobId/summary — сводка
router.get('/job/:jobId/summary', validateParams(z.object({ jobId: z.string().uuid() })), asyncHandler(async (req, res) => {
  sendSuccess(res, await discrepancyService.getSummary(req.params.jobId));
}));

// POST /api/discrepancies — создать
router.post('/', validateBody(createDiscrepancySchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await discrepancyService.create(req.body), 201);
}));

// PATCH /api/discrepancies/:id — обновить
router.patch('/:id', validateParams(idParam), validateBody(updateDiscrepancySchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await discrepancyService.update(req.params.id, req.body));
}));

export default router;
