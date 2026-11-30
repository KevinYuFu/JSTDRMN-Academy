# Refactor 2: backlog

Changes that bring the code in line with [DESIGN-PHILOSOPHY.md](./DESIGN-PHILOSOPHY.md). Take them one at a time, in order where possible. When you find a new problem of the same kind, add it here.

Written 2026-11-29, from a review of `main` at `3bd68f1` (still accurate at `2c53772`). Line counts and file lists are from that commit.

## Status

Each item has one status: **Not started**, **Started**, or **Finished**. Set **Started** when work on it begins, and **Finished**, with the PR number, in the PR that completes it. Keep this table and the item's own status line in step.

| # | Item | Status | PR |
|---|---|---|---|
| 1 | `lib/env.ts`: read env vars in one place | Finished | #46 |
| 2 | Split `app/actions.ts` by feature | Not started | |
| 3a | Feature folders: mentors | Not started | |
| 3b | Feature folders: events and announcements | Not started | |
| 3c | Feature folders: programs and lessons | Not started | |
| 3d | Feature folders: checkout and billing | Not started | |
| 3e | Feature folders: skill tree | Not started | |
| 3f | Feature folders: staff dashboard and people | Not started | |
| 4 | Inject deps into billing and checkout | Not started | |
| 5a | `fulfillCheckout` uses `normalizeProduct` | Not started | |
| 5b | Enums for status fields | Not started | |
| 6a | Rewrite source-text tests | Not started | |
| 6b | Colocate tests | Not started | |

## 1. Add `lib/env.ts` and read env vars only there

**Status:** Finished (PR #46)

**Problem:** `process.env` is read in 16 files. `lib/config.ts` exists, but routes such as `app/api/stripe/webhook/route.ts`, `app/api/discord/callback/route.ts` and `app/api/cron/announcements/route.ts` read env directly. A missing or invalid value fails mid-request instead of at startup.

**Change:**
- Create `lib/env.ts` that parses every variable with zod: optional ones (Stripe, HubSpot, Discord, Bunny keys) parse to `undefined` and keep today's no-op fallbacks.
- Replace every `process.env` read outside `lib/env.ts` with an import. Fold `lib/config.ts` into it or have it import from it.
- Add a lint rule banning `process.env` outside `lib/env.ts`.

**What was done:** `env()` reads `process.env` on every call (tests set variables between cases), trims values, treats blank as unset, and folds the alias names (`NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_URL`, `TEACHER_EMAILS`). `lib/config.ts` reads from it. `no-restricted-properties` in `eslint.config.mjs` bans `process.env` in `app/`, `components/`, `lib/` and `proxy.ts`, except `lib/env.ts` and tests. Scripts and `prisma/seed.ts` are separate processes and still read `process.env`.

**Not done, on purpose:** failing at startup. App code has no required variable of its own (Prisma already fails loudly without `DATABASE_URL`), and crashing on a malformed optional value would take production down over a typo. Revisit if a required variable is added.

**Why first:** small, low conflict, and later items depend on it.

## 2. Split `app/actions.ts` by feature

**Status:** Not started

**Problem:** `app/actions.ts` is 559 lines and holds 17 actions for unrelated features: `login`, `signup`, `logout`, `completeLesson`, `postComment`, `addLesson`, `addCohort`, `grantAccess`, `revokeAccess`, `startCheckout`, `confirmMockPayment`, `requestSession`, `saveMentor`, `setMentorActive`, `saveEvent`, `saveEventType`, `saveAnnouncement`. Unrelated changes collide in one file.

**Change:** move each group into its feature's `actions.ts` (auth, lessons, access, checkout, mentors, events, announcements). The existing `app/*-actions.ts` files move the same way. Update imports and the `files` list in `eslint.config.mjs` that applies the cached-reader rule to actions.

## 3. Move to feature folders, starting with mentors

- **3a Mentors:** Not started
- **3b Events and announcements:** Not started
- **3c Programs and lessons:** Not started
- **3d Checkout and billing:** Not started
- **3e Skill tree:** Not started
- **3f Staff dashboard and people:** Not started

**Problem:** `lib/` is flat (46 modules and 38 tests) and so is most of `components/`. One feature is spread out; mentors alone live in `lib/mentors.ts`, `lib/mentor-copy.ts`, `lib/mentor-drafts.ts`, the mentor readers in `lib/content.ts`, `components/mentor-card-face.tsx`, `components/mentor-form.tsx`, `components/mentor-roster.tsx`, `components/mentor-draft-review.tsx`, two actions in `app/actions.ts`, and the pages.

**Change:** create `features/<name>/` with `data.ts`, `rules.ts`, `actions.ts`, `components/` and tests, as described in the design philosophy. Do mentors first and treat it as the template. Move Stripe, HubSpot, Discord and video code into `integrations/`. Keep `app/` routes thin.

**Note:** cached readers in `lib/content.ts` move into each feature's `data.ts`, keeping their `"use cache"`, `cacheTag` and `cacheLife` calls and the tags in `lib/content-tags.ts`. Keep the lint rule that stops saves from importing cached readers; update its paths.

## 4. Inject dependencies into billing and checkout, and remove the module-loader hack

**Status:** Not started

**Problem:** Prisma is imported directly in 23 files, including pages and API routes, so nothing can be swapped in a test. `lib/checkout-landing.test.ts` works around this by rewriting Node's module resolver and passing fakes through globals (`__payPrisma`, `__payStripe`, `__payUser`).

**Change:**
- Give `fulfillCheckout`, `grantEntitlement`, `revokeEntitlement`, `revokeByExternalId` (in `lib/billing.ts`) and the checkout/webhook logic a `deps` argument with real defaults, using the pattern in the design philosophy (rule 4) and `lib/skill-tree-store.ts`.
- Rewrite `lib/checkout-landing.test.ts` to pass fake deps and delete the module-loader patching.
- After that, page and route files query through a feature's `data.ts`, not `prisma` directly.

## 5. Replace string status fields with enums, and keep one translator

**Status:** Not started

**Problem:** `role`, `product`, `access`, `billing`, `placement`, `status` and `mode` are `String` in `prisma/schema.prisma`. Legacy values (`course`, `ash`, `ash_subscription`, `teacher`, `admin`) are translated in code, and the translation is already duplicated: `fulfillCheckout` in `lib/billing.ts` re-implements `normalizeProduct` from `lib/entitlements.ts` inline.

**Change:**
- **5a**, right away: make `fulfillCheckout` call `normalizeProduct`.
- **5b**, then: write a migration that rewrites legacy values in the database, switch the columns to Prisma enums, and delete the legacy translation code. If enums aren't wanted, keep one zod schema per field as the only translator.
- Check this against `prisma/v02/schema.prisma` so the two schemas don't drift.

## 6. Make tests check behavior, and put them next to the code

- **6a Rewrite source-text tests:** Not started
- **6b Colocate tests:** Not started

**Problem:** 16 test files call `readFileSync` and many assert on the text of source files. They break on harmless refactors, which makes every change touch tests that didn't need to change. All tests also sit in `lib/`, whatever they test.

**Change:**
- Rewrite source-text assertions to call the code and check results. Where a source check guards a real rule (for example "this file must not import X"), move it into an ESLint rule instead.
- Move tests next to their code as features move (item 3), and widen the `test` script in `package.json` from `lib/*.test.ts` to cover `features/**/*.test.ts` and `integrations/**/*.test.ts`.

## Order and conflicts

Don't start item 2 or 3 while another agent (for example Grok) is mid-refactor on the same files. Moving files on top of in-flight changes causes painful merges. Item 1 and the quick fix in item 5 are safe to do any time.
