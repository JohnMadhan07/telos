import { prisma } from "../db.js";
import type { Goal } from "../generated/prisma/client.js";
import { addDays } from "../lib/time.js";
import { computeHabit, computeMetric, type HabitComputed, type MetricComputed } from "./computed.js";

/** How far back check-ins are loaded for streaks. */
const STREAK_LOOKBACK_DAYS = 400;

export type GoalWithComputed<G extends Goal = Goal> = G & {
  computed: ({ type: "metric" } & MetricComputed) | ({ type: "habit" } & HabitComputed);
};

/** Loads recent check-in dates for the given habit goals, keyed by goal id. */
export async function loadCheckinDates(goalIds: string[], today: Date) {
  const map = new Map<string, Date[]>();
  if (goalIds.length === 0) return map;
  const rows = await prisma.habitCheckin.findMany({
    where: { goalId: { in: goalIds }, checkDate: { gte: addDays(today, -STREAK_LOOKBACK_DAYS), lte: today } },
    select: { goalId: true, checkDate: true },
  });
  for (const r of rows) map.set(r.goalId, [...(map.get(r.goalId) ?? []), r.checkDate]);
  return map;
}

export function withComputed<G extends Goal>(goal: G, checkins: Date[], today: Date): GoalWithComputed<G> {
  if (goal.trackingType === "habit") {
    return { ...goal, computed: { type: "habit", ...computeHabit({ daysPerWeek: goal.daysPerWeek ?? 7, checkins }, today) } };
  }
  return {
    ...goal,
    computed: {
      type: "metric",
      ...computeMetric(
        {
          currentValue: Number(goal.currentValue ?? 0),
          targetValue: Number(goal.targetValue ?? 0),
          startDate: goal.startDate,
          deadline: goal.deadline,
        },
        today,
      ),
    },
  };
}

/** Adds computed fields to a list of goals, loading habit check-ins in one query. */
export async function withComputedAll<G extends Goal>(goals: G[], today: Date): Promise<GoalWithComputed<G>[]> {
  const checkins = await loadCheckinDates(
    goals.filter((g) => g.trackingType === "habit").map((g) => g.id),
    today,
  );
  return goals.map((g) => withComputed(g, checkins.get(g.id) ?? [], today));
}
