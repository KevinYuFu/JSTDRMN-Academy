# Design philosophy

How code in this repo is organized, and how to decide where a change goes. Read this before adding a feature, moving files, or adding an abstraction.

## The goal

A change should touch as few files and as few lines as possible. Every rule below serves that goal. When a rule and the goal disagree, the goal wins.

## Rule 1: Organize by feature, not by file type

Everything about one feature lives in one folder: its data access, its rules, its server actions, its components and its tests.

```
features/mentors/
  data.ts           reads and writes for mentors (the only place that queries mentor tables)
  rules.ts          pure logic: validation, slugs, sorting (no database, no React)
  actions.ts        "use server" actions for this feature
  components/       UI that only this feature uses
  rules.test.ts     tests sit next to the code they test
```

- `app/` holds routes only. A page reads data through a feature's `data.ts`, renders the feature's components, and stays short.
- Shared code lives in a few named places:
  - `components/ui/` for generic UI primitives
  - `lib/` for cross-cutting helpers: database client, env, auth, cache tags
  - `integrations/` for outside services: Stripe, HubSpot, Discord, video
- If only one feature uses something, it belongs in that feature's folder, not in `lib/` or `components/`.
- A feature may import another feature's `data.ts`, `rules.ts` or exported components. It must not reach into another feature's internal files.

**Test:** to change how mentors work, you should only need to open `features/mentors/` and maybe one route in `app/`.

## Rule 2: One fact, one place

Every fact the code depends on is defined once. Everything else imports it.

- **Env vars:** read only through `env()` in `lib/env.ts`, parsed with zod. No `process.env` anywhere else; ESLint enforces it.
- **Allowed values** (roles, products, billing modes, statuses): one enum or one zod schema each. Translating legacy values happens in that one place.
- **Prices, URLs, copy defaults:** one constant, imported where needed.
- **Duplicated logic:** if you're about to write a second copy, import the first one instead. If the first one doesn't quite fit, change it.

**Test:** adding a new role, product, or env var should be a one-file change plus whatever UI shows it.

## Rule 3: Data over code

Prefer making a new thing a database row or a config entry, not a new page, branch or string.

- A new program is a `Course` row. A new event type is an `EventType` row. A new menu item is an entry in `lib/nav.ts`.
- When you add a feature, ask: "will there be more of these?" If yes, model it as data from the start.

## Rule 4: Inject dependencies at the edges only

Pass in the things that talk to the outside world, so tests can swap them for fakes. Don't add dependency injection anywhere else.

**Inject these:** the database client, Stripe, HubSpot, Discord, the clock (`now`), and random IDs.

**The pattern:** an optional `deps` argument that defaults to the real thing. Callers in the app never pass it; tests do.

```ts
type BillingDeps = { db: Db; stripe: StripeLike | null; now: () => Date };

const realDeps = (): BillingDeps => ({ db: prisma, stripe: stripeClient(), now: () => new Date() });

export async function fulfillCheckout(id: string, deps: BillingDeps = realDeps()) {
  const checkout = await deps.db.checkout.findUnique({ where: { id } });
  // ...
}
```

- Type `deps` as narrowly as possible: only the methods the function uses. `lib/skill-tree-store.ts` (`SkillTreeStore` plus `skillTreeClient(prisma)`) is the model to copy.
- **Don't** add a DI container, service classes, or interfaces for things that have one implementation and never touch the outside world.
- **Don't** inject into React components. Components get data as props from the page.
- Never patch Node's module loader or use globals to swap a dependency in a test. If a test needs that, the code needs a `deps` argument.
  - Exception: the `server-only` stub in `lib/test-register.cjs`. It replaces a marker package that throws outside Next.js; it doesn't swap a dependency.

## Rule 5: Keep logic pure and push I/O to the outside

Split each feature into:

1. **Pure rules** (`rules.ts`): inputs in, decision out. No database, no network, no `Date.now()`. `lib/entitlements.ts` is the model.
2. **Data** (`data.ts`): fetches and saves, little or no logic.
3. **Actions and pages:** read input, call data, call rules, save, redirect.

Pure rules get most of the tests, because they're fast and don't need fakes.

## Rule 6: Portable only where it's generic

Don't try to make every piece work in another project. App features depend on this app's users, roles and entitlements, and making them portable adds layers that make every change touch more files.

Make these portable (no imports from features, no app-specific types):

- `components/ui/`
- `integrations/*` (Stripe, HubSpot, Discord, video providers)
- pure rule modules where it costs nothing

Everything else can assume it lives in this app.

## Rule 7: Tests check behavior, not source text

- Test what a function returns or what it saved, through its public interface.
- Don't read source files and assert on their text. Those tests break on harmless refactors.
- Put each test next to the code it covers.

## Rule 8: Guard boundaries with lint, not memory

When a boundary matters (for example "saves must not read cached content"), add a `no-restricted-imports` rule in `eslint.config.mjs` so the mistake can't be made. Write the reason in the rule's message.

## Checklist before you finish a change

- [ ] The change lives in one feature folder, plus at most the route that shows it.
- [ ] No new `process.env` outside `lib/env.ts`.
- [ ] No second copy of an existing rule, constant, or value translation.
- [ ] Anything that touches the outside world can be swapped through `deps`.
- [ ] New logic has a behavior test next to it.
- [ ] No new abstraction that has only one use.
