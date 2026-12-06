import type { z } from "zod";
import { prisma } from "../db.js";
import { HttpError } from "../lib/errors.js";
import { addDays, localDay } from "../lib/time.js";
import type { putLogSchema } from "../schemas/logs.js";
import { withComputedAll } from "./goalView.js";
import { averageScore, canLogGoal, resolveLogWeek, reviewWeekOf, sumHours } from "./weeklyLog.js";

type PutLog = z.output<typeof putLogSchema>;

const goalSummary = { select: { id: true, code: true, title: true, status: true, trackingType: true } } as const;

function weekOrThrow(requested: Date, today: Date) {
  const r = resolveLogWeek(requested, today);
  if ("error" in r) throw new HttpError(400, r.error, { weekOf: r.error });
  return r.weekOf;
}

/**
 * Everything the weekly review needs for one week: the Active goals (with pace), each
 * one's entry for the week if there is one, entries for goals no longer Active, and the
 * week's total hours against the budget.
 */
export async function getWeek(userId: string, requested?: Date, now = new Date()) {
  const today = localDay(now);
  const defaultWeekOf = reviewWeekOf(today);
  const week = requested ? weekOrThrow(requested, today) : defaultWeekOf;

  const [user, active, logs, openTasks] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { weeklyHoursBudget: true } }),
    prisma.goal.findMany({ where: { userId, status: "active" }, orderBy: { code: "asc" } }),
    prisma.weeklyLog.findMany({
      where: { goal: { userId }, weekOf: week },
      include: { goal: goalSummary },
      orderBy: { goal: { code: "asc" } },
    }),
    prisma.task.findMany({
      where: { goal: { userId, status: "active" }, status: { not: "done" } },
      select: { id: true, goalId: true, title: true, dueDate: true, status: true, estHours: true },
      orderBy: { dueDate: "asc" },
    }),
  ]);

  const byGoal = new Map(logs.map((l) => [l.goalId, l]));
  const goals = (await withComputedAll(active, today)).map((g) => ({
    ...g,
    log: byGoal.get(g.id) ?? null,
    openTasks: openTasks.filter((t) => t.goalId === g.id),
  }));

  return {
    today,
    weekOf: week,
    weekEnd: addDays(week, 6),
    defaultWeekOf,
    budget: user.weeklyHoursBudget,
    totalHours: sumHours(logs),
    averageScore: averageScore(logs),
    goals,
    otherLogs: logs.filter((l) => l.goal.status !== "active"),
  };
}

/** Create or update one goal's entry for a week (one row per goal per week). */
export async function putLog(userId: string, input: PutLog, now = new Date()) {
  const week = weekOrThrow(input.weekOf, localDay(now));
  const goal = await prisma.goal.findFirst({ where: { id: input.goalId, userId }, select: { id: true, status: true } });
  if (!goal) throw new HttpError(404, "Goal not found.");

  const existing = await prisma.weeklyLog.findUnique({
    where: { goalId_weekOf: { goalId: goal.id, weekOf: week } },
    select: { id: true },
  });
  const blocked = canLogGoal(goal.status, Boolean(existing));
  if (blocked) throw new HttpError(409, blocked);

  const data = {
    hoursSpent: input.hoursSpent,
    finished: input.finished ?? null,
    blocker: input.blocker ?? null,
    score: input.score,
  };
  return prisma.weeklyLog.upsert({
    where: { goalId_weekOf: { goalId: goal.id, weekOf: week } },
    create: { goalId: goal.id, weekOf: week, ...data },
    update: data,
    include: { goal: goalSummary },
  });
}
