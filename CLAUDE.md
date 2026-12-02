# JSTDRMN Academy

Next.js (App Router) and TypeScript site for JSTDRMN Academy, on Postgres via Prisma 6, deployed to Vercel with Neon. The README covers setup, roles, products and env vars; `docs/PLAN.md` covers architecture and the data model.

@AGENTS.md

## Names

`docs/GLOSSARY.md` lists the names to use for people, things students buy, and content, plus the old names the current code still uses. New code and new docs use the new names.

@docs/GLOSSARY.md

## How to design changes

Read `docs/DESIGN-PHILOSOPHY.md` before any change, and follow it: where code goes, when to inject dependencies, and the checklist to run before finishing. (The import below inlines it in Claude Code; other tools may only see this line.)

@docs/DESIGN-PHILOSOPHY.md

Older code doesn't follow the philosophy everywhere. New code does; don't rewrite old code to match unless that's the task.

Before opening a PR, check `docs/KNOWN-PITFALLS.md`: mistakes this repo has already made.

@docs/KNOWN-PITFALLS.md

## How work flows

Read `docs/WORKFLOW.md` before starting a task: who reviews and merges, where tasks live (the Notion Academy Work Tracker), the PR description rule, and the checks to run. The preview site uses the production database, so never save anything on a preview.

@docs/WORKFLOW.md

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
- `lib/`: logic, data access and integrations, with tests beside them
- `components/`: UI; `components/ui/` holds generic primitives
- `prisma/schema.prisma`: the live schema. `prisma/v02/` is a separate future database: never point `V02_DATABASE_URL` at the live one.

## Rules

- Access rules live in `lib/entitlements.ts`. Change them there and add a test.
- Cache Components is on (`next.config.ts`): data reads are `"use cache"` functions in `lib/content.ts`, tagged via `lib/content-tags.ts`; saves call `refreshContent` with the tags they change. `partialPrefetching` is off on purpose (reason in the config).
- Tests run in plain Node: `lib/test-register.cjs` stubs `server-only` so server modules can load.
- Checkout, webhooks and saves must not use cached readers from `lib/content`; ESLint enforces this.
- Migrations run on every deploy (`prisma migrate deploy`). Never edit a migration that's already committed; add a new one.
- Stripe, HubSpot, Discord and Bunny must keep working with their env vars unset (mock or no-op).
