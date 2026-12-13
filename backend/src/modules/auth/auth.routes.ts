import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { authenticate } from '../../middleware/auth.js';
import { AppError } from '../../errors/AppError.js';
import { loginSchema, registerSchema } from './auth.schema.js';
import type { AuthService } from './auth.service.js';

export function createAuthRouter(authService: AuthService): Router {
  const router = Router();

  router.post(
    '/register',
    asyncHandler(async (req, res) => {
      const input = registerSchema.parse(req.body);
      const result = await authService.register(input);
      res.status(201).json(result);
    }),
  );

  router.post(
    '/login',
    asyncHandler(async (req, res) => {
      const input = loginSchema.parse(req.body);
      const result = await authService.login(input);
      res.status(200).json(result);
    }),
  );

  // Always 200. The app asks this on every load, so an old or broken token must
  // not look like a failed request in the browser console.
  router.get(
    '/session',
    asyncHandler(async (req, res) => {
      const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization ?? '');
      const token = match?.[1]?.trim();
      res.status(200).json({ user: token ? await authService.findUserByToken(token) : null });
    }),
  );

  router.get(
    '/me',
    authenticate,
    asyncHandler(async (req, res) => {
      if (!req.user) {
        throw AppError.unauthorized();
      }
      res.status(200).json({ user: await authService.getCurrentUser(req.user.id) });
    }),
  );

  return router;
}
