import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { AppError } from '../errors/AppError.js';
import { getConfig } from '../config.js';
import { verifyToken } from '../utils/jwt.js';

function readToken(header: string | undefined): string {
  if (!header) {
    throw AppError.unauthorized('Authentication token is required');
  }

  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    throw AppError.unauthorized('Authentication token must use the Bearer scheme');
  }

  return token;
}

/** Reads a JWT from the Authorization header and attaches the user to the request. */
export const authenticate: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
  try {
    const token = readToken(req.headers.authorization);
    const payload = verifyToken(token, getConfig().jwtSecret);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    next(AppError.unauthorized('Authentication token is invalid or has expired'));
  }
};

export const requireAdmin: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
  if (req.user?.role !== 'admin') {
    next(AppError.forbidden('Only an admin can perform this action'));
    return;
  }
  next();
};
