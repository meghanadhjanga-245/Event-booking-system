import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/AppError.js';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: { message: `Route ${req.method} ${req.originalUrl} was not found`, code: 'NOT_FOUND' },
  });
}

/** Turns service and validation errors into one predictable JSON shape. */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: {
        message: error.message,
        code: error.code,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        details: error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  // express.json() throws a SyntaxError for broken JSON bodies.
  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({
      error: { message: 'Validation failed: the request body is not valid JSON', code: 'INVALID_JSON' },
    });
    return;
  }

  console.error('Unexpected error:', error);
  res.status(500).json({
    error: { message: 'Something went wrong on the server', code: 'INTERNAL_ERROR' },
  });
}
