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

## Deploy

Vercel builds the client to `client/dist` and serves the API from `api/index.ts`
(see `vercel.json`). Set `DATABASE_URL` (Neon pooled), `DIRECT_URL` (Neon direct)
and `JWT_SECRET` in the Vercel project. Run migrations with `npm run migrate`.

## Build plan

| Day | Build | Status |
| --- | --- | --- |
| 1 | Repo, Neon database, migrations for all 6 tables, login and logout | Done |
| 2 | Goals CRUD, status endpoint with the 5 rules, rule tests | |
| 3 | /api/dashboard with metric and habit pace, check-in endpoints | |
| 4 | Login page, Dashboard, GoalCard, PaceBadge, "Done today" button | |
| 5 | Goals pages, StatusChangeDialog, ParkedList, tasks CRUD | |
| 6 | Weekly log API, /review flow, mobile polish | |
| 7 | Seed starter goals, fix bugs, README | |
