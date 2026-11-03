# IrishPal

A responsive web app that helps parents with little or no Irish support children doing primary-school homework in a Gaelscoil. Tagline: “A helping hand with Irish homework.” The primary entry point is photographing or uploading a homework page, then choosing Untangle homework.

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
- `artifacts/api-server` — shared API service for homework analysis and pronunciation

## Architecture decisions

- Families can try it without creating an account; AI requests run through the API service.
- Child level, settings, and completed activities are stored locally in the browser.
- Adaptive homework analysis uses Replit AI Integrations with Gemini to understand pasted text and worksheet photos.
- Pronunciation combines Gemini sound guidance and transient ElevenLabs v4 audio through the authenticated connector, never browser speech synthesis. Gaeilge clips use language code `ga` and v4 inline IPA. Alice is the initial voice, not a certified Irish dialect voice. Audio is not stored in the database.
- Dublin/Leinster is a school-use target, not a guaranteed native regional accent. Teacher pronunciation takes precedence; AI sound guidance and audio are not educator-reviewed.
- Experimental sound/blend/word audio is screened for obvious artifacts before playback. Automated acceptance does not establish phonetic correctness; rejected audio is withheld with an explicit error.
- Learning guidance reveals explanations progressively so the app supports the child rather than completing homework for them.

## Product

- Parent dashboard with suggested activities and progress
- Curriculum topic library from Naíonáin Bheaga through Rang 6
- Guided homework-help flow with plain-English explanations
- Adaptive analysis of pasted homework or worksheet photos across Irish, maths through Irish, English, SESE, and mixed tasks
- Homework photos can be captured in-app (rear camera preferred), previewed and retaken before use; gallery upload and native phone-camera fallback remain available. Camera tracks stop on capture/close/navigation; photos are sent for analysis only on explicit submission.
- Class-appropriate parent prompts, child actions, understanding checks, and a concealed private answer check
- Irish and English phrases shown together with pronunciation controls
- Short practice activities with immediate feedback
- Settings for child level, pronunciation, and local progress
- Word pronunciation coach: sound-by-sound mouth cues, slow blending, whole-word audio, optional spoken parent guidance, and dictionary pronunciation references
- Direct "Listen to this phrase" playback beside homework-result and library-topic phrases, with replay, stop, cancellation, one shared phrase player and transient caching

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Homework images must be JPEG, PNG, or WebP and no larger than 8 MB.
- AI guidance should be treated as learning support; unclear source text is identified rather than presented as certain.
- Progress is device-local until accounts and server persistence are added.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
