# Glossary

The words this academy uses, and what each one means.

There are two lists. **New names** are the ones to use from now on: in the new database (`prisma/v02/`), in new code, and in conversation. **Old names** are what the current site and database still say, each with its new name.

When an old name and a new name disagree, the new name wins. Don't add new code that uses an old name unless it is reading old data.

## New names

### People

Everyone has a student's permissions. Each role above that adds more.

| Name | Who they are |
|---|---|
| Student | Anyone with an account. Can buy and take courses, bootcamps, coaching and Headliner. |
| Instructor | Teaches courses and bootcamps. Doesn't have to be teaching one right now. |
| Mentor | An instructor who offers coaching. An instructor becomes a mentor by ticking a "mentor" box. Every mentor is listed for coaching. |
| Staff | Can change anything on the site. |

What exactly each role can do beyond a student is still being decided.

### Things you can buy

A **purchasable** is anything a student can pay for. Paying gives them **access**: the right to use what they bought.

| Purchasable | What it gives access to |
|---|---|
| Headliner | A monthly subscription. Gives the Library, plus perks such as the Headliner Discord. |
| Course | One class, paid once, kept forever. Ash's FB2B is a course. |
| Bootcamp | A live class with set dates. A bootcamp is its own thing, not a kind of course. |
| Coaching | One-on-one sessions with a mentor. |

### Content

| Name | What it is |
|---|---|
| Library | The collection of on-demand videos. Headliner gives access to it. |
| Lesson | One part of a course, bootcamp or the Library, such as a video. |

### Not decided yet

- Whether a mentor is a column on the instructor or a table of its own.
- How a bootcamp is stored: its dates, and the group of students who take it together.

## Old names

What the current site and database say, and the new name for each.

| Old name | Where you see it | New name |
|---|---|---|
| Lead | Role in `lib/roles.ts` | Staff |
| Teacher, admin | Older role values, read as Lead | Staff |
| Mentor (role) | Role in `lib/roles.ts`: one-on-ones | Mentor (an instructor with the mentor box ticked) |
| Mentor card | `Mentor` table: the public profile shown for Private Sessions | Part of a mentor's profile |
| Private Sessions | Menu tab | Coaching |
| Product | `Product` type in `lib/entitlements.ts`: `headliner`, `program`, `cohort` | Purchasable |
| Program | A product value, and the menu's name for the class grid | Course |
| Course, ash | Older product values, read as program | Course |
| Course (table) | `Course` table: holds every class, of any kind | Split into course, bootcamp and the Library |
| Kind | `Course.kind`: `course`, `bootcamp`, `plan` | Which purchasable it is |
| Plan | `Course.kind` for a hidden subscription, such as "Intro courses" | Headliner |
| Access type | `Course.access`: `open`, `subscription`, `purchase`, `cohort`, `headliner` | How a purchasable is paid for |
| Open | `Course.access` for a free course | Free |
| Intro courses | Free and subscription on-demand courses | The Library |
| Cohort | One run of a bootcamp, with its own start date | Bootcamp (how runs are stored is not decided) |
| Entitlement | `Entitlement` table: a saved grant of access | Access |
| Offer | `Offer` type in `lib/catalog.ts`: the price and label at checkout | Purchasable |
| `normalizeProduct`, `normalizeRole` | Functions that translate older saved values | Go away once old rows are rewritten |
