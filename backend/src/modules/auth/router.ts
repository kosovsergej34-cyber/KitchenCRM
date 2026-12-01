import { Router } from 'express';
import { authService } from './service.js';
import { validateBody } from '../../middleware/validate.js';
import { authMiddleware } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
} from './schemas.js';

const router = Router();

// POST /api/auth/register
router.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.register(req.body);
    sendSuccess(res, result, 201);
  })
);

// POST /api/auth/login
router.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.login(req.body.email, req.body.password);
    sendSuccess(res, result);
  })
);

// POST /api/auth/refresh
router.post(
  '/refresh',
  validateBody(refreshTokenSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.refresh(req.body.refreshToken);
    sendSuccess(res, result);
  })
);

// GET /api/auth/profile
router.get(
  '/profile',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const user = await authService.getProfile(req.user!.userId);
    sendSuccess(res, user);
  })
);

export default router;
