import { Router } from 'express';
import {
  loginController,
  logoutController,
  meController,
  registerController,
} from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth.middleware';

/**
 * Builds the authentication router mounted under /api/auth.
 */
export function createAuthRouter(): Router {
  const router = Router();

  router.post('/register', registerController);
  router.post('/login', loginController);
  router.post('/logout', logoutController);
  router.get('/me', requireAuth, meController);

  return router;
}
