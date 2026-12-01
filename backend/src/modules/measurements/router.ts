import { Router } from 'express';
import { z } from 'zod';
import { measurementService } from './service.js';
import { validateBody, validateQuery, validateParams } from '../../middleware/validate.js';
import { authMiddleware } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import {
  createMeasurementSchema,
  updateMeasurementSchema,
  completeMeasurementSchema,
  listMeasurementsQuerySchema,
  createRoomSchema,
} from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);

router.get(
  '/',
  validateQuery(listMeasurementsQuerySchema),
  asyncHandler(async (req, res) => {
    const r = await measurementService.list(req.query as any);
    sendPaginated(res, r.items, r.total, r.page, r.pageSize);
  })
);

router.get('/:id', validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await measurementService.getById(req.params.id));
}));

router.post('/', validateBody(createMeasurementSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await measurementService.create(req.body), 201);
}));

router.patch('/:id', validateParams(idParam), validateBody(updateMeasurementSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await measurementService.update(req.params.id, req.body));
}));

router.patch('/:id/complete', validateParams(idParam), validateBody(completeMeasurementSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await measurementService.complete(req.params.id, req.body));
}));

router.post('/:id/rooms', validateParams(idParam), validateBody(createRoomSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await measurementService.addRoom(req.params.id, req.body), 201);
}));

export default router;
