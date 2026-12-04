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

## Release database snapshots

A version is a git tag plus a matching Neon branch of the production database. Prisma migrations only go forward, so going back to an old tag needs the database from that same moment.

Neon project `mute-butterfly-00887425` (org "Vercel: JSTDRMN Academy", Free plan). Production is the branch `main` (`br-curly-butterfly-b7os5bx9`). Saved so far:

| Git tag | Neon branch | Source point |
|---|---|---|
| v0.1.1 (tagged Dec 2, 2026, 10:52 AM ET) | `release-v0.1.1` | production at Dec 4, 2026, 1:06 AM ET, LSN `0/47753E8` (about 38 hours after the tag) |

### Each time you tag a version

1. Right after `git tag`, create the Neon branch from production, with no compute and no expiry:
   ```bash
   neon branches create --project-id mute-butterfly-00887425 --name release-<tag> --parent main --no-compute
   ```
   Console: Branches → Create branch → parent `main`, name `release-<tag>`, no compute.
2. Check it: `neon branches list --project-id mute-butterfly-00887425` shows `release-<tag>` with "Expires At: never".
3. Add a row to the table above: tag, Neon branch, and the source point (time and LSN from the branch's `parent_timestamp` and `parent_lsn`).

Saved release branches never expire. We stay on the Free plan, which has no protected branches, so the only guard is not deleting them. Don't add a compute to a release branch; it would use compute hours.

### Restore

Test every restore on a copy first. Never point a restore at production.

1. **Look at a saved release without changing anything (safe).** Create a new branch from it, add a compute, and query it:
   ```bash
   neon branches create --project-id mute-butterfly-00887425 --name check-release-<tag> --parent release-<tag>
   ```
2. **Point the app at a saved release (safe for production data).** Copy the release branch's connection string into a separate Vercel environment or a local `.env`. Production keeps its own data. Needs Yu Fu's OK, because it's an env change.
3. **Restore production from a saved release. DESTROYS the current production data** on that branch (all databases on it). Neon keeps the old state in a backup branch (`preserve_under_name`), which counts toward the branch limit.
   ```bash
   neon branches restore main release-<tag> --preserve-under-name main-before-restore-<date>
   ```
   Only with Yu Fu's OK.
4. **Roll back to a point in time. DESTROYS the target branch's current data** after that point. The 6-hour window only limits these rewinds; it does not delete saved release branches.
   ```bash
   neon branches restore <target> ^self@<RFC3339 timestamp> --preserve-under-name <target>-before-restore-<date>
   ```
   To look at an earlier point on `main` without changing anything, create a new branch at that time: `neon branches create --name pit-check --parent <RFC3339 timestamp> --no-compute`.

When a restore keeps a backup branch and the restored branch has child branches, Neon moves those children onto the backup branch.

### Neon Free plan limits (checked Dec 4, 2026)

- Point-in-time restore window: 6 hours, capped at 1 GB of change history. This only limits rewinding to a past moment. Saved release branches never expire.
- We stay on the Free plan.
- Branches: 10 per project, counting `main`. Extra branches aren't available on Free.
- Storage: 1 GB per project. A child branch is billed on the changes since it was created, so each long-lived release branch grows as production changes. No charge on Free, but writes fail once the project hits 1 GB.
- Compute: 100 CU-hours per project per month. Branches without a compute use none.
- Snapshots: 1 manual snapshot. Not used; release branches do the job.
- Protected branches: not available on Free.
