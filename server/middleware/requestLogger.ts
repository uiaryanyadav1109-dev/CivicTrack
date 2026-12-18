import type express from 'express';
import { logEvent } from '../services/logger';

export function requestLoggerMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  if (!req.path.startsWith('/api')) {
    next();
    return;
  }
  const start = Date.now();
  res.on('finish', () => {
    const durationMs = Date.now() - start;
    const reqWithId = req as express.Request & { requestId?: string };
    logEvent(res.statusCode >= 500 ? 'error' : 'info', 'api_request', {
      requestId: reqWithId.requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs,
    });
  });
  next();
}
