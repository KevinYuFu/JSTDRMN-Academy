# Workflow

How work on this repo is planned, built, reviewed and tracked. What to work on next is not here: it lives in Notion (below), because it changes every day.

## Who does what

- **Yu Fu** owns the project. Only Yu merges, and Yu approves anything risky.
- **Croc** (the Academy Site Manager bot) reviews every PR with a score out of 10 and inline comments, posted under Yu's GitHub account, and keeps the Notion tracker honest.
- **Builders** (Grok/Cursor agents) and **Claude Code** build tasks, one task and one PR at a time.

## Where things live

| What | Where |
|---|---|
| Rules that don't change | This repo: `CLAUDE.md`, `docs/DESIGN-PHILOSOPHY.md`, `docs/KNOWN-PITFALLS.md`, this file |
| Code work: tasks, bugs, PRs, status | Notion **Academy Work Tracker**, one row per task or PR. Use its **Open work** view, sorted by priority. |
| How the tracker works | The tracker's parent page in Notion, "Online academy with subscriptions" |
| The cleanup effort: scores, rules, PR list | Notion row **Cleanup and refactor** |
| When and how to write a plan | Notion page **Plan-first workflow** |
| Old snapshots and builder prompts | Notion **Academy Archive** (history only; don't use it for current work) |
| Yu's business to-dos | Notion **Tasks** (not for code work) |

Plans and backlog items go in tracker rows, never in repo files or as text on Notion pages.

## Doing a task

1. **Pick** a row from Open work, highest priority first.
2. **Plan only if Yu asks.** A plan is a short check that Yu agrees with the direction, not a technical proof (template on the Plan-first page). Small, safe fixes skip it.
3. **Branch** from fresh `main`, one branch and one PR per task. Never force-push, never push another builder's branch.
4. **Build**, following `docs/DESIGN-PHILOSOPHY.md` and `docs/KNOWN-PITFALLS.md`. Older bugs you notice: list them in the PR's details for Yu; they become tracker rows only after Yu confirms.
5. **Check** (below), then open the PR with the description rule (below).
6. **Update the tracker row**: Status, Owner bot, Branch, PR number and link, full head commit SHA, preview link.
7. **Review**: Croc reviews. Fix every finding, or reply with the reason you disagree. Push, then update the row.
8. **Merge**: Yu merges. Set the row to Merged, tick Done, and put the merge commit in Head commit.

## Line rules for refactors

- Removing repeated code must cut lines (not counting tests). If sharing the code doesn't make it smaller, leave the copies.
- Readability refactors should cut lines or stay about even.
- Moving code (feature folders) isn't covered by the line rule; Yu decides whether to do it.

## Checks before asking for review

- `npm test`, `npm run lint`, and `npx next typegen && npx tsc --noEmit`.
- On changed React files: `npx -y react-doctor@latest --scope changed`, with no new warnings.
- Your own review of the diff: `/simplify` and `/code-review` in Claude Code (the Cursor builders use deslop and thermo-nuclear review).
- **The preview site uses the production database. Never save, create or delete anything on a preview.** Only look and click. Test anything that writes locally against a throwaway Postgres (`npm run review:local`).
- On the real preview (Playwright in Claude Code): click through what changed at desktop and narrow widths, take a screenshot of each required check, and confirm the console is clean. Preview auto-login as Lead is on purpose; it isn't a bug.

## PR description rule

Short plain English, for every PR:

1. One resume-style sentence: what was done, where, and the short reason. No title, no "What/Why" labels.
2. A `File | What it does` table. Mark new files **New**, and say what was removed.
3. One size line, only if over the aim (cleanup PRs: measured non-test lines added and removed).
4. **Could break:** 1–3 short bullets.
5. Yu's required checks, one line each with a screenshot link.
6. The real Vercel preview link, never localhost, even for docs-only PRs. Get it from the Vercel bot's comment on the PR.
7. Everything else in a folded `<details>` block, including a "Skills run" line (what was run, and why anything wasn't).

No filler. PR 42 is the reference example.

## Tool tips

- `gh pr edit` fails on this repo (a GitHub Projects deprecation error). Edit a PR description with `gh api -X PATCH repos/{owner}/{repo}/pulls/<n> -F body=@file.md`.
- In zsh, quote any `gh api` path that contains `?`.
- Read Croc's reviews with `gh api repos/{owner}/{repo}/pulls/<n>/reviews` and inline comments with `.../pulls/<n>/comments`.
