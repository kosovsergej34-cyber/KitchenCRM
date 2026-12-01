import { Router } from 'express';
import { z } from 'zod';
import { documentService } from './service.js';
import { validateBody, validateQuery, validateParams } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';
import { generateDocumentSchema, updateDocStatusSchema, listDocumentsQuerySchema } from './schemas.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

router.use(authMiddleware);

router.get('/', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'ACCOUNTANT', 'PRODUCTION'), validateQuery(listDocumentsQuerySchema), asyncHandler(async (req, res) => {
  const r = await documentService.list(req.query as any);
  sendPaginated(res, r.items, r.total, r.page, r.pageSize);
}));

router.get('/:id', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'ACCOUNTANT', 'PRODUCTION'), validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await documentService.getById(req.params.id));
}));

router.post('/generate', requireRole('OWNER', 'MANAGER', 'ACCOUNTANT'), validateBody(generateDocumentSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await documentService.generate(req.body), 201);
}));

router.patch('/:id/status', requireRole('OWNER', 'MANAGER', 'ACCOUNTANT'), validateParams(idParam), validateBody(updateDocStatusSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await documentService.updateStatus(req.params.id, req.body.status, req.body.signedAt));
}));

// POST /api/v1/documents/:id/regenerate — перегенерация PDF (не для SIGNED)
router.post('/:id/regenerate', requireRole('OWNER', 'MANAGER', 'ACCOUNTANT'), validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await documentService.regeneratePdf(req.params.id));
}));

// GET /api/v1/documents/:id/download — скачать PDF (S3 → redirect, локально → стрим)
router.get('/:id/download', requireRole('OWNER', 'MANAGER', 'DESIGNER', 'ACCOUNTANT', 'PRODUCTION'), validateParams(idParam), asyncHandler(async (req, res) => {
  const loc = await documentService.getPdfLocation(req.params.id);
  if (loc.redirectUrl) {
    res.redirect(loc.redirectUrl);
    return;
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(loc.document.number)}.pdf"`);
  res.sendFile(loc.localPath!);
}));

export default router;
