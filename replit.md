# Gaeilge Companion

A responsive web app that helps parents with little or no Irish support children doing primary-school homework in a Gaelscoil.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/gaeilge-companion/src/App.tsx` — application routes, curated learning content, and local progress state
- `artifacts/gaeilge-companion/src/index.css` — visual theme and responsive styling
- `artifacts/api-server` — shared API service, currently unused by the frontend-only MVP

## Architecture decisions

- The first release is frontend-only so families can try it immediately without creating an account.
- Child level, settings, and completed activities are stored locally in the browser.
- Pronunciation uses browser speech synthesis when the device supports an Irish voice.
- Learning guidance reveals explanations progressively so the app supports the child rather than completing homework for them.

## Product

- Parent dashboard with suggested activities and progress
- Curriculum topic library from Naíonáin Bheaga through Rang 6
- Guided homework-help flow with plain-English explanations
- Irish and English phrases shown together with pronunciation controls
- Short practice activities with immediate feedback
- Settings for child level, pronunciation, and local progress

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Browser voice quality and Irish-language availability vary by device.
- Progress is device-local until accounts and server persistence are added.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
