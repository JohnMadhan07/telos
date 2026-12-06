import { prisma } from "../db.js";
import { addDays, localDay, weekOf } from "../lib/time.js";
import { hoursUntilActivatable, MAX_ACTIVE_GOALS, STARTER_GOALS } from "./goalRules.js";
import { withComputedAll } from "./goalView.js";
import { reviewWeekOf } from "./weeklyLog.js";

/**
 * Everything the one-screen dashboard needs: 4 headline numbers, one card per Active
 * goal with its pace, the Parked list with time left before activation, and the last
 * review score.
 */
export async function getDashboard(userId: string, now = new Date()) {
  const today = localDay(now);
  const thisWeek = weekOf(today);
  const weekEnd = addDays(thisWeek, 6);
  // Hours come from weekly logs, written at the Sunday review for the week just ended, so on
  // a Sunday the headline shows that week rather than the one that has only just begun.
  const hoursWeek = reviewWeekOf(today);

  const [user, active, parked, weekLogs, openTasks, lastLog] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { weeklyHoursBudget: true } }),
    prisma.goal.findMany({ where: { userId, status: "active" }, orderBy: { code: "asc" } }),
    prisma.goal.findMany({ where: { userId, status: "parked" }, orderBy: { parkedAt: "asc" } }),
    prisma.weeklyLog.findMany({ where: { goal: { userId }, weekOf: hoursWeek }, select: { hoursSpent: true } }),
    prisma.task.findMany({
      where: { goal: { userId }, status: { not: "done" }, dueDate: { lte: weekEnd } },
      select: { dueDate: true },
    }),
    prisma.weeklyLog.findFirst({ where: { goal: { userId } }, orderBy: { weekOf: "desc" }, select: { weekOf: true } }),
  ]);

  const activeGoals = await withComputedAll(active, today);
  const everActivated = new Set(
    (
      await prisma.goalStatusEvent.findMany({
        where: { goal: { userId }, toStatus: "active" },
        distinct: ["goalId"],
        select: { goalId: true },
      })
    ).map((e) => e.goalId),
  );
  // Starter waiver: while fewer than 3 goals have ever been Active, Parked goals can go Active at once.
  const starterOpen = everActivated.size < STARTER_GOALS;
  const onTrack = activeGoals.filter((g) => g.computed.pace === "on_track").length;

  const lastReview = lastLog
    ? await prisma.weeklyLog.aggregate({
        where: { goal: { userId }, weekOf: lastLog.weekOf },
        _avg: { score: true },
      })
    : null;

  return {
    today,
    weekOf: thisWeek,
    headline: {
      activeGoals: { count: active.length, max: MAX_ACTIVE_GOALS },
      onTrack: { count: onTrack, of: active.length },
      hoursThisWeek: {
        spent: weekLogs.reduce((sum, l) => sum + Number(l.hoursSpent), 0),
        budget: user.weeklyHoursBudget,
        weekOf: hoursWeek,
      },
      tasksDue: {
        overdue: openTasks.filter((t) => t.dueDate < today).length,
        thisWeek: openTasks.filter((t) => t.dueDate >= today).length,
      },
    },
    activeGoals,
    parked: parked.map((g) => {
      return {
        id: g.id,
        code: g.code,
        title: g.title,
        category: g.category,
        trackingType: g.trackingType,
        why: g.why,
        parkedAt: g.parkedAt,
        hoursUntilActivatable: hoursUntilActivatable(g.parkedAt, now, starterOpen && !everActivated.has(g.id)),
      };
    }),
    lastReview: lastLog && lastReview
      ? { weekOf: lastLog.weekOf, score: Math.round((lastReview._avg.score ?? 0) * 10) / 10 }
      : null,
  };
}
