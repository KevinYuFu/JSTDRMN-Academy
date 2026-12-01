# Known pitfalls

Mistakes this repo has already made. Check each one that applies before you open a PR. When a review finds a new mistake that keeps coming back, add it here.

Two older pitfalls live elsewhere: "write paths never read cached content" is in `CLAUDE.md`, and "no duplicate helpers" is rule 2 of `docs/DESIGN-PHILOSOPHY.md`.

## Pages and speed

1. **No `loading.tsx` or Suspense fallback on a page that loads in under 300 ms.** React holds a fallback for about 300 ms, so a fast page gets slower. Measure the route before adding one. (PR 31 closed, PR 34, PR 36.)
2. **No staff data in cached or prerendered output.** That means video links, hidden mentors, and anything only teachers or Leads should see. (PR 36.)
3. **Measure before claiming a speed gain.** Try it on a throwaway branch with a production build against a throwaway local Postgres, never the `.env` database (`next build` prerenders from it and clicking around `next start` can write to it): `next build`, then `next start`, and compare before and after. If there's no gain, stop. (Step 6 G promised a gain and ended with none.)
4. **One responsive layout.** Don't build separate mobile and desktop copies of the same thing.

## Scope

5. **Fix only bugs your PR caused.** Found an older bug? List it under the PR's details for Yu Fu; it becomes a Backlog row once Yu Fu confirms it.
6. **Match the Notion "Academy DB Design" page** when changing the schema or anything that shows its data.
7. **Don't flip-flop inside a PR.** Decide, then commit. PR 34 had 23 commits, including turning a setting on, then off, then a revert.
8. **Remove leftovers when you drop an approach.** No half-used components, helpers or files from the idea you abandoned.

## Testing and review

9. **Unit tests use fakes, never a real database.**
10. **Review on the real preview site, not just tests.** Click through what changed at desktop and narrow widths, and check the console is clean.
11. **Aim for a clean review.** Fix every finding, including small ones, before asking for a re-review.
