import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from './app';
import { issueNotificationStreamTicket } from './services/notificationService';

interface StartedServer {
  baseUrl: string;
  close: () => Promise<void>;
}

async function startTestServer(uploadsDir: string): Promise<StartedServer> {
  const app = createApp({ uploadsDir });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

test('Express HTTP API integration: health, OpenAPI, security headers, RBAC guards, map geojson, and public analytics', async () => {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'civictrack-api-test-'));
  const srv = await startTestServer(uploadsDir);

  try {
    // 1. Health endpoints (/api/health and /api/v1/health) + security headers
    const healthRes = await fetch(`${srv.baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-powered-by'), null);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.ok(healthRes.headers.get('content-security-policy')?.includes("object-src 'none'"));
    assert.ok(
      healthRes.headers.get('content-security-policy')?.includes('https://*.basemaps.cartocdn.com')
    );

    const healthJson = (await healthRes.json()) as Record<string, unknown>;
    assert.equal(healthJson.status, 'ok');
    assert.equal(typeof healthJson.geminiConfigured, 'boolean');
    assert.equal('GEMINI_API_KEY' in healthJson, false);

    const v1HealthRes = await fetch(`${srv.baseUrl}/api/v1/health`);
    assert.equal(v1HealthRes.status, 200);

    // 2. OpenAPI 3.1 JSON & HTML Docs
    const specRes = await fetch(`${srv.baseUrl}/api/openapi.json`);
    assert.equal(specRes.status, 200);
    const spec = (await specRes.json()) as { openapi: string; paths: Record<string, unknown> };
    assert.equal(spec.openapi, '3.1.0');
    assert.ok('/api/field-officer/tasks' in spec.paths);
    assert.ok('/api/notifications/stream-token' in spec.paths);

    const docsRes = await fetch(`${srv.baseUrl}/api/docs`);
    assert.equal(docsRes.status, 200);
    const docsHtml = await docsRes.text();
    assert.ok(docsHtml.includes('CivicTrack API Reference'));

    // 3. Unauthenticated RBAC 401 checks on all protected endpoints
    const protectedEndpoints: Array<{ method: string; path: string }> = [
      { method: 'GET', path: '/api/auth/me' },
      { method: 'GET', path: '/api/authority/workspace' },
      { method: 'GET', path: '/api/field-officer/tasks' },
      { method: 'GET', path: '/api/analytics/admin' },
      { method: 'GET', path: '/api/analytics/departments' },
      { method: 'GET', path: '/api/analytics/officers' },
      { method: 'GET', path: '/api/analytics/export?scope=executive' },
      { method: 'POST', path: '/api/uploads/image' },
      { method: 'GET', path: '/api/notifications/summary' },
      { method: 'POST', path: '/api/notifications/stream-token' },
      { method: 'GET', path: '/api/notifications/stream' },
    ];

    for (const ep of protectedEndpoints) {
      const r = await fetch(`${srv.baseUrl}${ep.path}`, { method: ep.method });
      assert.equal(
        r.status,
        401,
        `Expected 401 Unauthorized on ${ep.method} ${ep.path}, got ${r.status}`
      );
    }

    // 4. Spatial endpoints (/api/map/issues?format=geojson, /api/map/issues/nearby, /api/map/boundaries)
    const mapRes = await fetch(
      `${srv.baseUrl}/api/map/issues?format=geojson&north=35.5&south=6.5&east=97.4&west=68.1`
    );
    assert.equal(mapRes.status, 200);
    const mapJson = (await mapRes.json()) as {
      mode: string;
      issues: Array<Record<string, unknown>>;
      geojson?: { type: string; features: Array<{ geometry: { type: string } }> };
    };
    assert.equal(mapJson.mode, 'public');
    assert.ok(Array.isArray(mapJson.issues));
    assert.equal(mapJson.geojson?.type, 'FeatureCollection');
    for (const issue of mapJson.issues) {
      assert.equal('citizenId' in issue, false);
      assert.equal('citizenName' in issue, false);
      assert.equal('officialRemarks' in issue, false);
    }

    const badCoordsRes = await fetch(`${srv.baseUrl}/api/map/issues/nearby?lat=999&lng=77`);
    assert.equal(badCoordsRes.status, 400);

    const boundariesRes = await fetch(`${srv.baseUrl}/api/map/boundaries`);
    assert.equal(boundariesRes.status, 200);
    const boundariesJson = (await boundariesRes.json()) as {
      country: string;
      statesAndUts: Array<{ code: string; name: string }>;
    };
    assert.equal(boundariesJson.country, 'India');
    assert.ok(boundariesJson.statesAndUts.length >= 28);

    // 5. Public analytics & formula-safe CSV export (zero PII / officerPerformance excluded)
    const pubAnalyticsRes = await fetch(`${srv.baseUrl}/api/analytics/public`);
    assert.equal(pubAnalyticsRes.status, 200);
    const pubAnalytics = (await pubAnalyticsRes.json()) as {
      kpis: { totalComplaints: number };
      departmentAggregates: unknown[];
      officerPerformance?: unknown;
    };
    assert.equal(typeof pubAnalytics.kpis.totalComplaints, 'number');
    assert.ok(Array.isArray(pubAnalytics.departmentAggregates));
    assert.equal('officerPerformance' in pubAnalytics, false);

    const csvRes = await fetch(`${srv.baseUrl}/api/analytics/export?scope=public&format=csv`);
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.headers.get('content-type')?.includes('text/csv'));
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Category,Total,Resolved'));
    assert.ok(csvText.includes('Calculation Notes & Limitations'));

    // 6. Single-use SSE stream ticket lifecycle check
    const issued = issueNotificationStreamTicket('test-uid-sse-1');
    const controller = new AbortController();
    const sseRes = await fetch(
      `${srv.baseUrl}/api/notifications/stream?ticket=${encodeURIComponent(issued.ticket)}`,
      { signal: controller.signal }
    );
    assert.equal(sseRes.status, 200);
    assert.ok(sseRes.headers.get('content-type')?.includes('text/event-stream'));
    controller.abort();

    // Replay of consumed ticket must return 401
    const replayRes = await fetch(
      `${srv.baseUrl}/api/notifications/stream?ticket=${encodeURIComponent(issued.ticket)}`
    );
    assert.equal(replayRes.status, 401);
  } finally {
    await srv.close();
    fs.rmSync(uploadsDir, { recursive: true, force: true });
  }
});
