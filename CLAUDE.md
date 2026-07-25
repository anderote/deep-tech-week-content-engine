# Deep Tech Week Content Engine

## Overview
Media content engine for Deep Tech Week conferences. Reads from the shared Supabase DB, composes video with Remotion, serves a React dashboard.

## Commands
```bash
npm run dev          # Start Express API server (port 4001, from PORT in .env)
npm run dev:studio   # Start Remotion Studio
npm run dev:web      # Start Vite dashboard dev server (port 3001)
npm run start        # Production server
npm run typecheck    # Type check
```

## Architecture
- `src/server/` — Express API (assets, jobs, outputs)
- `src/remotion/` — Remotion compositions and components
- `src/web/` — React dashboard (Vite)
- `src/shared/` — Types shared between server and web
- `assets/` — Local file storage (git-ignored)

## Sibling Project
Conference platform at `../deep-tech-week/`. Supabase credentials in `.env`.
