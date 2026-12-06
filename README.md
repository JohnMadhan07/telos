# Telos

A private, single-user goals tracker that enforces the 3-active-goal rule.
Postgres (Neon) + Express + React + Node, TypeScript end to end.

## Layout

```
client/   React + Vite + Tailwind + TanStack Query (mobile-first UI)
server/   Express API, Prisma schema and migrations (server/prisma)
api/      Vercel serverless entry that wraps the Express app
```

## Local setup

```bash
cp .env.example .env          # fill in Neon URLs and a JWT secret
cp .env server/.env
npm install                   # also runs prisma generate
npm run migrate               # prisma migrate deploy
npm run dev                   # API on :3001, web on :5173 (proxies /api)
```

The first visit to `/login` shows "Create account". After the first user exists,
registration closes and the page becomes a plain login form.

## Goals API (Day 2)

All routes need a session and only ever see the logged-in user's goals.

| Method | Path | Does |
| --- | --- | --- |
| GET | `/api/goals?status=` | List goals, optionally by status |
| POST | `/api/goals` | Create a goal; it always starts Parked and gets the next `G` code |
| GET | `/api/goals/:id` | One goal with its tasks, weekly logs and status history |
| PATCH | `/api/goals/:id` | Edit fields, including `currentValue` (not status) |
| POST | `/api/goals/:id/status` | Change status: `{ status, closeNote?, deadline?, nextAction?, nextActionAt?, reason? }` |

The status endpoint runs these rules in one serializable transaction and answers
**409** with a plain message when one blocks the change (`server/src/services/goalRules.ts`):

1. **Cap**: at most 3 Active goals.
2. **Cooling-off**: a Parked goal waits 48 hours before it can become Active. The first 3 goals
   ever activated skip the wait, so a new account can start right away.
3. **Swap limit**: one swap per calendar month (UTC). A swap is activating a goal after an
   Active goal was dropped that month; the second one is refused.
4. **Required fields**: Active needs a deadline (metric goals), a next action and its day and
   time, and the deadline must be after today; Done or Dropped needs a close note.
5. **Audit**: every status change writes a `goal_status_events` row.

Run the tests with `npm --workspace server test`.

## Dashboard and check-ins (Day 3)

| Method | Path | Does |
| --- | --- | --- |
| GET | `/api/dashboard` | Headline numbers, Active goal cards with pace, Parked list, last review score |
| POST | `/api/goals/:id/checkins` | Mark today (or `{ date }`) done for a habit goal; idempotent |
| DELETE | `/api/goals/:id/checkins/:date` | Undo a check-in |
| GET | `/api/goals/:id/checkins?from=&to=` | Check-in history (defaults to this month) |

The dashboard's 4 headline numbers are Active goals (of 3), goals on track, hours logged
this week against the weekly budget, and open tasks (overdue and due this week).

Every goal from `/api/goals` and `/api/dashboard` carries `computed` fields, worked out at
read time (`server/src/services/computed.ts`):

- **Metric**: `progress`, `daysLeft`, `expected` and `pace`, using the spec's formulas.
- **Habit**: `completionRate` (check-ins in the last 14 days / days per week x 2),
  `currentStreak`, `doneToday`, `pace` and `last14` for the dot strip. Days aren't tied to
  weekdays, so a goal planned for N days a week gets 7 - N rest days in each 7-day block
  counted back from today; an empty today doesn't break the streak.

"Today", weeks (starting Sunday) and months follow `APP_TIMEZONE` (default `Asia/Kolkata`).

## Tasks API (Day 5)

| Method | Path | Does |
| --- | --- | --- |
| GET | `/api/tasks?goal_id=&status=` | List tasks (open first, by due date) with their goal |
| POST | `/api/tasks` | Create a task: `{ goalId, title, dueDate, estHours?, notes? }` |
| PATCH | `/api/tasks/:id` | Edit or complete; `completedAt` is set on done and cleared on reopen |
| DELETE | `/api/tasks/:id` | Delete a task |

## Screens

Dashboard (`/`), Goals with status tabs (`/goals`), New and Edit goal, Goal detail
(`/goals/:id`: progress, current value stepper, check-in calendar for habits, tasks,
weekly logs, status history and the status buttons), and Tasks (`/tasks`).

## Deploy

Vercel builds the client to `client/dist` and serves the API from `api/index.ts`
(see `vercel.json`). Set `DATABASE_URL` (Neon pooled), `DIRECT_URL` (Neon direct)
and `JWT_SECRET` in the Vercel project. Run migrations with `npm run migrate`.

## Build plan

| Day | Build | Status |
| --- | --- | --- |
| 1 | Repo, Neon database, migrations for all 6 tables, login and logout | Done |
| 2 | Goals CRUD, status endpoint with the 5 rules, rule tests | Done |
| 3 | /api/dashboard with metric and habit pace, check-in endpoints | Done |
| 4 | Login page, Dashboard, GoalCard, PaceBadge, "Done today" button | Done |
| 5 | Goals pages, StatusChangeDialog, ParkedList, tasks CRUD | Done |
| 6 | Weekly log API, /review flow, mobile polish | |
| 7 | Seed starter goals, fix bugs, README | |

## Weekly log and review (Day 6)

| Method | Path | Does |
| --- | --- | --- |
| GET | `/api/logs?week_of=` | One week for the review: Active goals with pace, open tasks and that week's entry, entries for goals no longer Active, total hours vs budget, average score |
| PUT | `/api/logs` | Create or update one goal's entry: `{ goalId, weekOf, hoursSpent, finished?, blocker?, score }` |

- Weeks run Sunday to Saturday and are named by their Sunday. Any date sent as `week_of` names
  the week it falls in; weeks that haven't started are refused.
- With no `week_of`, a review on a Sunday covers the week that just ended; on other days it
  covers the week in progress.
- Only Active goals get a new entry; an existing entry can still be edited after the goal leaves Active.
- On Sundays the dashboard's hours number shows the week just reviewed ("Hours last week").

`/review` is a 5-step flow: update current values, log hours / finished / blocker / score,
check pace (adjust the target or add a task for anything Behind), set next actions with a day
and time, then confirm against the weekly hours budget. Each step saves when you continue.
