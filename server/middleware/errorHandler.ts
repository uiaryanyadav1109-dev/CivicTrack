import type express from 'express';
import multer from 'multer';
import { redactSensitiveText } from '../validation';
import { logEvent } from '../services/logger';

export function globalErrorHandler(
  err: unknown,
  req: express.Request,
  res: express.Response,
  _next: express.NextFunction
): void {
  const requestId = (req as { requestId?: string }).requestId;
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: `Upload validation error: ${err.message}`, requestId });
    return;
  }
  if (err instanceof Error && err.message.includes('CORS')) {
    res.status(403).json({ error: err.message, requestId });
    return;
  }
  const safeMsg = err instanceof Error ? redactSensitiveText(err.message) : 'Unexpected server error.';
  logEvent('error', safeMsg, { requestId, path: req.path, method: req.method });
  res.status(500).json({
    error: process.env.NODE_ENV === 'production' ? 'An internal server error occurred.' : safeMsg,
    requestId,
  });
}
