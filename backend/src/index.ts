import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp } from './runtime.js';

/**
 * Vercel runs this file as one function and sends every request to it.
 * The database connects on the first request, so the build never needs it.
 */
const app = express();

app.use((req: Request, res: Response, next: NextFunction) => {
  getApp()
    .then((api) => api(req, res, next))
    .catch(next);
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('The API could not start:', error);
  res
    .status(500)
    .json({ error: { message: 'The API could not start', code: 'START_FAILED' } });
});

export default app;
