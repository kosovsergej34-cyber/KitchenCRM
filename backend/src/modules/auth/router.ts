import { Router } from 'express';
import { authService } from './service.js';
import { validateBody } from '../../middleware/validate.js';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { loginRateLimiter, refreshRateLimiter } from '../../middleware/rateLimit.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
} from './schemas.js';

const router = Router();

// POST /api/v1/auth/login — публичный
router.post(
  '/login',
  loginRateLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.login(req.body.email, req.body.password);
    sendSuccess(res, result);
  })
);

// POST /api/v1/auth/refresh — публичный
router.post(
  '/refresh',
  refreshRateLimiter,
  validateBody(refreshTokenSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.refresh(req.body.refreshToken);
    sendSuccess(res, result);
  })
);

// POST /api/v1/auth/logout — отзывает refresh-токен на сервере
router.post(
  '/logout',
  validateBody(refreshTokenSchema),
  asyncHandler(async (req, res) => {
    await authService.logout(req.body.refreshToken);
    sendSuccess(res, { loggedOut: true });
  })
);

// Регистрация — ТОЛЬКО для владельца/админа (не публичная)
router.post(
  '/register',
  authMiddleware,
  requireRole('OWNER'),
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.register(req.body);
    sendSuccess(res, result, 201);
  })
);

// GET /api/v1/auth/profile — авторизованный
router.get(
  '/profile',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const user = await authService.getProfile(req.user!.userId);
    sendSuccess(res, user);
  })
);

export default router;
