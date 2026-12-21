import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as authController from '../controllers/auth.controller.js';
import { authenticate, optionalAuthenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { loginSchema, changePasswordSchema } from '../validators/auth.validator.js';

const router = Router();

// 登录限流：每个 IP 15 分钟最多 10 次失败尝试（演示环境适当放宽，生产可调回 5）
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { success: false, message: '登录尝试过于频繁，请 15 分钟后再试' },
});

router.post('/login', loginLimiter, validateBody(loginSchema), authController.login);
router.post('/logout', optionalAuthenticate, authController.logout);
router.get('/me', authenticate, authController.me);
router.put('/password', authenticate, validateBody(changePasswordSchema), authController.changePassword);

export default router;
