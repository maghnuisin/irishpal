# IrishPal

Web app (irishpal.app) helping parents with little or no Irish support a child's
Gaelscoil homework: photograph a page, tap "Untangle homework", get plain guidance.

Product and architecture notes: @replit.md
Product decisions, with reasons: @.agents/memory/MEMORY.md (read the linked note before changing that area)

## Commands

- `pnpm install`
- API: `pnpm --filter @workspace/api-server run build`, then `node --env-file=.env artifacts/api-server/dist/index.mjs` (port 8080)
- Web: `pnpm --filter @workspace/gaeilge-companion run dev` (port 5173, proxies /api to 8080)
- Check before finishing: `pnpm run build`, and `pnpm --filter <package> run test` for `@workspace/api-server` and `@workspace/gaeilge-companion`
- API contract lives in `lib/api-spec`; after editing run its `codegen`, never hand-edit generated files
- Database: `pnpm --filter @workspace/db run push` (needs DATABASE_URL)

## Rules

- This repository is public. Never commit keys; secrets go in `.env` (see `.env.example`).
- No mandatory accounts for parents.
- ElevenLabs costs money: phrases only, on demand, always behind the monthly cap.
- The owner is not a developer. Explain changes in plain language.
- Keep Replit fallbacks working until the live site has moved.
