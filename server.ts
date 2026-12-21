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
import { getAdminFirestore } from './server/services/adminFirestore';
import { logEvent } from './server/services/logger';
import { runSlaEscalationJob } from './server/services/slaEngineService';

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

  if (process.env.SLA_SCHEDULER_ENABLED !== 'false') {
    const intervalMs = Math.max(
      60_000,
      Number(process.env.SLA_SCHEDULER_INTERVAL_MS) || 5 * 60 * 1000
    );
    const runScheduledEvaluation = async () => {
      const db = getAdminFirestore();
      if (!db) return;
      try {
        const summary = await runSlaEscalationJob({
          db,
          triggeredByUid: 'sla-scheduler',
          triggeredByName: 'Scheduled SLA Engine',
        });
        if (summary.escalationsCreated > 0) {
          logEvent('info', 'Scheduled SLA escalation job completed', {
            evaluated: summary.evaluatedCount,
            escalationsCreated: summary.escalationsCreated,
            notificationsCreated: summary.notificationsCreated,
          });
        }
      } catch (err) {
        logEvent('error', 'Scheduled SLA escalation job failed', {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    };
    setTimeout(() => void runScheduledEvaluation(), 30_000);
    setInterval(() => void runScheduledEvaluation(), intervalMs);
  }
}

startServer();
