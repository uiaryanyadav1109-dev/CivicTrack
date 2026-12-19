import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config();
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { getConfiguredProjectId } from './server/authMiddleware';
import { validateServerEnv } from './server/env';
import { createApp } from './server/app';
import { logEvent } from './server/services/logger';

const envReport = validateServerEnv(process.env, getConfiguredProjectId() || null);
for (const warn of envReport.warnings) {
  console.warn(`[CivicTrack Env] ${warn}`);
}
if (!envReport.valid) {
  for (const err of envReport.errors) {
    console.error(`[CivicTrack Env Error] ${err}`);
  }
  if (process.env.NODE_ENV === 'production') {
    process.exit(1);
  }
}

const PORT = Number(process.env.PORT) || 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const app = createApp({ uploadsDir: UPLOADS_DIR, envReport });

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    logEvent('info', 'CivicTrack server started', { port: PORT, env: process.env.NODE_ENV || 'development' });
  });
}

startServer();
