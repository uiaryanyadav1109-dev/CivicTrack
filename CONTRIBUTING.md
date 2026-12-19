# Contributing to CivicTrack India

Thank you for contributing to **CivicTrack India — Report. Track. Resolve.**

## Development Setup

1. Fork the repository and create a feature branch:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Install dependencies:
   ```bash
   npm install --legacy-peer-deps
   ```
3. Copy environment templates without committing secrets:
   ```bash
   cp firebase-applet-config.example.json firebase-applet-config.json
   cp .env.example .env.local
   ```
4. Start the local Express + Vite server:
   ```bash
   npm run dev
   ```

## Quality Checks Before Opening a Pull Request

Run all checks locally before submitting:

```bash
npm run lint
npm run build
npx tsx --test src/utils/*.test.ts server/*.test.ts firestore.rules.test.ts
```

## Coding & Security Conventions

- **Never commit** `.env`, `.env.local`, `firebase-applet-config.json`, or any API keys.
- **Never prefix private secrets** with `VITE_` or `NEXT_PUBLIC_`.
- **Enforce RBAC server-side** and in `firestore.rules`; never rely on client-side checks alone.
- **Preserve existing user data** and mark any synthetic records with `isDemoSeed: true` and `@example.com` emails.

## Reporting Security Issues

See [SECURITY.md](SECURITY.md) for responsible disclosure instructions.
