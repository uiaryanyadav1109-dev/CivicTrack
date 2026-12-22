# CivicTrack India — Verified Feature Status

- **Implemented & Verified Locally:**
  - Server-mediated complaint submission (`POST /api/issues`) and private cloud drafts (`/api/issues/drafts*`).
  - Universal 6-theme Light/Dark design system (`tricolour`, `aurora`, `emerald`, `sunset`, `midnight`, `paper`), centralized semantic tokens, `CustomCursor`, and 3D Indian Heritage landing background.
  - Versioned SLA policies, `Asia/Kolkata` working-hours/holiday math, Pause/Resume exceptions, and idempotent Level 1–3 escalation engine (`POST /api/sla/evaluate` + `server.ts` background interval).
  - Individual Complaint PDF, Complete Lifecycle History PDF, Role-Based Reports Centre (`/reports`), Report Builder, and `.pdf`/`.xlsx`/`.csv` exports with 24h TTL & revocation.
  - Smart Notification Centre (`/notifications`) with All/Unread/Read tabs, category pills, search, delete, pagination, preferences, and single-use ticket SSE.
- **External Provider Dependent:**
  - Live Gemini AI (`GEMINI_API_KEY`), Geniffy memory (`GENIFFY_API_KEY`), Resend/SendGrid email (`EMAIL_PROVIDER` + API key), MapTiler enhanced tiles (`VITE_MAPTILER_KEY`), and Render Cron trigger (`SLA_CRON_SECRET`).
  - Browser Push Notifications (not configured; no VAPID keys or push service worker).
