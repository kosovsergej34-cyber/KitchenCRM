import { Router } from 'express';
import { z } from 'zod';
import { documentService } from './service.js';
import { validateBody, validateQuery, validateParams } from '../../middleware/validate.js';
import { authMiddleware } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import { generateDocumentSchema, updateDocStatusSchema, listDocumentsQuerySchema } from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);

router.get('/', validateQuery(listDocumentsQuerySchema), asyncHandler(async (req, res) => {
  const r = await documentService.list(req.query as any);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

router.get('/:id', validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await documentService.getById(req.params.id));
}));

router.post('/generate', validateBody(generateDocumentSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await documentService.generate(req.body), 201);
}));

router.patch('/:id/status', validateParams(idParam), validateBody(updateDocStatusSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await documentService.updateStatus(req.params.id, req.body.status, req.body.signedAt));
}));

export default router;
