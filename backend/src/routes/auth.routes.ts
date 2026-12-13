import { Router } from 'express';
import { loginController, registerController } from '../controllers/auth.controller';

/**
 * Builds the authentication router mounted under /api/auth.
 */
export function createAuthRouter(): Router {
  const router = Router();

  router.post('/register', registerController);
  router.post('/login', loginController);

  return router;
}
