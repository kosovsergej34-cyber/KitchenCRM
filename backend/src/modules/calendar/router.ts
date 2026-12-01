import { Router } from 'express';
import { z } from 'zod';
import { calendarService } from './service.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';
import { createEventSchema, listEventsQuerySchema } from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);

router.get('/', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'MEASURER', 'INSTALLER', 'ACCOUNTANT', 'PRODUCTION'), validateQuery(listEventsQuerySchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await calendarService.list(req.query as any));
}));

router.get('/today', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'MEASURER', 'INSTALLER', 'ACCOUNTANT', 'PRODUCTION'), asyncHandler(async (_req, res) => {
  sendSuccess(res, await calendarService.today());
}));

router.post('/', requireRole('OWNER', 'MANAGER'), validateBody(createEventSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await calendarService.create(req.body), 201);
}));

router.patch('/:id/toggle', requireRole('OWNER', 'MANAGER'), validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await calendarService.toggleComplete(req.params.id));
}));

router.delete('/:id', requireRole('OWNER', 'MANAGER'), validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await calendarService.delete(req.params.id));
}));

export default router;
