import { Router, type Request, type Response, type NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../../config/env.js';
import { portalService } from './service.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';
import { requestCodeSchema, verifyCodeSchema, reviewDesignSchema } from './schemas.js';
import { PORTAL_AUDIENCE } from '../../middleware/auth.js';
import { otpRequestRateLimiter, otpVerifyRateLimiter } from '../../middleware/rateLimit.js';
import { z } from 'zod';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });

// portal-аутентификация клиента (отдельная от staff)
function portalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next({ status: 401, message: 'Не авторизован' });
  }
  try {
    // Принимаем ТОЛЬКО portal-токены (aud=portal). Staff-токен сюда не подойдёт.
    const payload = jwt.verify(header.slice(7), config.jwt.secret, {
      algorithms: ['HS256'],
      audience: PORTAL_AUDIENCE,
    }) as { clientId?: unknown; role?: unknown };
    if (payload.role !== 'CLIENT' || typeof payload.clientId !== 'string' || !payload.clientId) {
      return next({ status: 403, message: 'Требуется вход клиента' });
    }
    req.clientId = payload.clientId;
    next();
  } catch {
    next({ status: 401, message: 'Недействительный токен' });
  }
}

declare module 'express-serve-static-core' {
  interface Request {
    clientId?: string;
  }
}

// POST /api/portal/auth/request-code
router.post('/auth/request-code', otpRequestRateLimiter, validateBody(requestCodeSchema), asyncHandler(async (req, res) => {
  const result = await portalService.requestCode(req.body.phone);
  sendSuccess(res, result);
}));

// POST /api/portal/auth/verify
router.post('/auth/verify', otpVerifyRateLimiter, validateBody(verifyCodeSchema), asyncHandler(async (req, res) => {
  const result = await portalService.verifyCode(req.body.phone, req.body.code);
  sendSuccess(res, result);
}));

// Защищённые маршруты
router.use(portalAuth);

// GET /api/portal/orders
router.get('/orders', asyncHandler(async (req, res) => {
  sendSuccess(res, await portalService.listOrders(req.clientId!));
}));

// GET /api/portal/orders/:id
router.get('/orders/:id', validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await portalService.getOrder(req.clientId!, req.params.id));
}));

// GET /api/portal/orders/:id/designs
router.get('/orders/:id/designs', validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await portalService.getDesigns(req.clientId!, req.params.id));
}));

// POST /api/portal/designs/:id/review
router.post('/designs/:id/review', validateParams(idParam), validateBody(reviewDesignSchema), asyncHandler(async (req, res) => {
  sendSuccess(res, await portalService.reviewDesign(req.clientId!, req.params.id, req.body.action));
}));

// GET /api/portal/documents/:id/download — скачать свой документ (только SENT/SIGNED)
router.get('/documents/:id/download', validateParams(idParam), asyncHandler(async (req, res) => {
  const loc = await portalService.getDocumentPdf(req.clientId!, req.params.id);
  if (loc.redirectUrl) {
    res.redirect(loc.redirectUrl);
    return;
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(loc.document.number)}.pdf"`);
  res.sendFile(loc.localPath!);
}));

// GET /api/portal/orders/:id/documents
router.get('/orders/:id/documents', validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await portalService.getDocuments(req.clientId!, req.params.id));
}));

// GET /api/portal/orders/:id/payments
router.get('/orders/:id/payments', validateParams(idParam), asyncHandler(async (req, res) => {
  sendSuccess(res, await portalService.getPayments(req.clientId!, req.params.id));
}));

export default router;
