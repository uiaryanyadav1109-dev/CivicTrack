import crypto from 'crypto';
import type express from 'express';
import { redactSensitiveData, redactSensitiveText } from '../validation';

export type LogLevel = 'info' | 'warn' | 'error';

export function logEvent(
  level: LogLevel,
  message: string,
  meta?: Record<string, unknown>
): void {
  if (process.env.NODE_ENV === 'test' && level !== 'error') {
    return;
  }
  const cleanMsg = redactSensitiveText(message);
  const safeMeta = meta ? (redactSensitiveData(meta) as Record<string, unknown>) : undefined;
  const entry = {
    ts: new Date().toISOString(),
    level,
    msg: cleanMsg,
    ...(safeMeta ? { meta: safeMeta } : {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export function attachRequestId(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const incoming = req.headers['x-request-id'];
  const requestId =
    typeof incoming === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(incoming)
      ? incoming
      : crypto.randomUUID();
  (req as express.Request & { requestId?: string }).requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}
