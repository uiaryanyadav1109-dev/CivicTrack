# Geniffy (Gennify) Integration in CivicTrack India

CivicTrack India integrates the **`geniffy`** Node.js SDK (`"geniffy": "^0.9.0"` in `package.json`) as an **optional, server-side contextual memory layer** for AI-assisted civic workflows.

## Where Geniffy Is Integrated

| File | Role |
| :--- | :--- |
| [server/services/geniffyService.ts](../server/services/geniffyService.ts) | Initializes `new Geniffy({ apiKey: process.env.GENIFFY_API_KEY })`, exposes `isGeniffyConfigured()`, `fetchGeniffyBriefing(spaceId, cue)` (with 2.5s fail-open timeout), and `recordGeniffyInteraction(spaceId, noteText)`. |
| [server/routes/aiRoutes.ts](../server/routes/aiRoutes.ts) | Calls `fetchGeniffyBriefing` and `recordGeniffyInteraction` across `/api/ai/assistant`, `/api/ai/insights`, `/api/ai/assist-writing`, `/api/ai/analyze`, and `/api/help/ask`. |
| [server/routes/healthRoutes.ts](../server/routes/healthRoutes.ts) | Reports non-secret boolean `geniffyConfigured` on `GET /api/health`. |
| [server/services/settingsService.ts](../server/services/settingsService.ts) | Surfaces `geniffy-memory` connection status (`connected` vs `not_configured`) in `GET /api/settings/connected-services`. |
| [server/env.ts](../server/env.ts) & [.env.example](../.env.example) | Documents `GENIFFY_API_KEY` as a backend-only secret (never prefixed with `VITE_`). |

## How It Works

1. **Isolated Memory Spaces:** Authenticated AI requests scope memory to department or user spaces without storing raw personal PII.
2. **Fail-Open Design:** If `GENIFFY_API_KEY` is unset or a briefing request exceeds 2.5 seconds, `fetchGeniffyBriefing` returns `null` so Gemini AI and core civic workflows continue operating without interruption.
3. **Advisory Only:** Geniffy memory briefings provide historical context to Gemini prompts; neither Geniffy nor Gemini autonomously approves, rejects, or closes complaints.
