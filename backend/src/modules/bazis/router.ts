import { Router } from 'express';
import { z } from 'zod';
import { bazisService } from './service.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });
const listQuery = z.object({ orderId: z.string().uuid().optional() });

const importSchema = z.object({
  orderId: z.string().uuid(),
  designId: z.string().uuid().optional(),
  sourceFileUrl: z.string().optional(),
  manifest: z.object({
    projectName: z.string(),
    parts: z.array(z.object({
      name: z.string(),
      quantity: z.number().optional(),
      length: z.number().optional(),
      width: z.number().optional(),
      thickness: z.number().optional(),
      material: z.object({ code: z.string(), name: z.string() }).optional(),
      edges: z.any().optional(),
      operations: z.any().optional(),
      holes: z.any().optional(),
    })),
    materials: z.array(z.object({ code: z.string(), name: z.string(), category: z.string().optional() })),
    hardware: z.array(z.object({ code: z.string(), name: z.string(), quantity: z.number() })).optional(),
  }),
});

const mappingSchema = z.object({
  bazisCode: z.string(),
  bazisName: z.string(),
  systemMaterialId: z.string().optional(),
  systemName: z.string().optional(),
  category: z.string().optional(),
});

router.use(authMiddleware);

router.get('/', validateQuery(listQuery), asyncHandler(async (req, res) => {
  sendSuccess(res, await bazisService.listProjects(req.query as any));
}));

// Материалы — статические маршруты ДО параметрических /:id,
// иначе GET /bazis/mappings валидируется как uuid и возвращает 400
// Материалы
router.get('/mappings', asyncHandler(async (_req, res) => {
  sendSuccess(res, await bazisService.listMappings());
}));

router.post('/mappings', requireRole('OWNER', 'MANAGER', 'DESIGNER'), validateBody(mappingSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await bazisService.createMapping(req.body), 201);
}));

router.get('/:id', validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await bazisService.getProject(req.params.id));
}));

router.get('/:id/unmapped', validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await bazisService.getUnmappedMaterials(req.params.id));
}));

router.post('/import', requireRole('OWNER', 'MANAGER', 'DESIGNER'), validateBody(importSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await bazisService.import(req.body), 201);
}));

export default router;
