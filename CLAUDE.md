# JSTDRMN Academy

Next.js (App Router) and TypeScript site for JSTDRMN Academy, on Postgres via Prisma 6, deployed to Vercel with Neon. The README covers setup, roles, products and env vars; `docs/PLAN.md` covers architecture and the data model.

@AGENTS.md

## How to design changes

Read `docs/DESIGN-PHILOSOPHY.md` before any change, and follow it: where code goes, when to inject dependencies, and the checklist to run before finishing. (The import below inlines it in Claude Code; other tools may only see this line.)

@docs/DESIGN-PHILOSOPHY.md

## Refactor backlog

`docs/REFACTOR2.md` lists the structural changes still to make. Read it before refactoring or moving files. Each item has a status (Not started, Started, Finished): set Started when you begin an item and Finished, with the PR number, in the PR that completes it. Update both the table and the item. When you spot a new problem of the same kind, add it.

The code doesn't match the design philosophy everywhere yet. New code follows the philosophy; don't rewrite old code to match unless the task is a backlog item.

## Commands

- `npm run dev`: applies migrations, then starts the dev server at http://127.0.0.1:43123
- `npm test`: runs `lib/*.test.ts` only (not subfolders). A test anywhere else is silently skipped; widen the glob in `package.json` when adding one.
- `npm run lint`: ESLint
- `npx next typegen && npx tsc --noEmit`: type-check (no npm script for it). `typegen` writes the gitignored `next-env.d.ts`; without it, image imports fail to type-check.
- `npm run review:local`: runs the app with a local Postgres and no `.env` (see `docs/LOCAL-REVIEW.md`)
- `npx prisma db seed`: one-time seed; never runs on deploy

Before finishing a change, run `npm test`, `npm run lint` and the type-check.

## Layout

- `app/`: routes, plus server actions in `app/actions.ts` and `app/*-actions.ts`
- `lib/`: all logic, data access and integrations (flat for now; see REFACTOR2 item 3), with tests beside them
- `components/`: UI; `components/ui/` holds generic primitives
- `prisma/schema.prisma`: the live schema. `prisma/v02/` is a separate future database: never point `V02_DATABASE_URL` at the live one.

## Rules

- Access rules live in `lib/entitlements.ts`. Change them there and add a test.
- Cache Components is on (`next.config.ts`): data reads are `"use cache"` functions in `lib/content.ts`, tagged via `lib/content-tags.ts`; saves call `refreshContent` with the tags they change. `partialPrefetching` is off on purpose (reason in the config).
- Tests run in plain Node: `lib/test-register.cjs` stubs `server-only` so server modules can load.
- Checkout, webhooks and saves must not use cached readers from `lib/content`; ESLint enforces this.
- Migrations run on every deploy (`prisma migrate deploy`). Never edit a migration that's already committed; add a new one.
- Stripe, HubSpot, Discord and Bunny must keep working with their env vars unset (mock or no-op).
