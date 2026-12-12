import { Router } from 'express';
import { registerController } from '../controllers/auth.controller';

/**
 * Builds the authentication router mounted under /api/auth.
 */
export function createAuthRouter(): Router {
  const router = Router();

  router.post('/register', registerController);

  return router;
}
