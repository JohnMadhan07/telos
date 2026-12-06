import { prisma } from "../db.js";
import { HttpError } from "../lib/errors.js";
import { localDay } from "../lib/time.js";
import { withComputed, loadCheckinDates } from "./goalView.js";

async function ownHabitGoal(userId: string, goalId: string) {
  const goal = await prisma.goal.findFirst({ where: { id: goalId, userId } });
  if (!goal) throw new HttpError(404, "Goal not found.");
  if (goal.trackingType !== "habit") throw new HttpError(409, "Check-ins are only for habit goals.");
  return goal;
}

/** Mark a day done. Idempotent: marking the same day twice keeps one check-in. */
export async function checkIn(userId: string, goalId: string, input: { date?: Date; note?: string }) {
  const goal = await ownHabitGoal(userId, goalId);
  const today = localDay(new Date());
  const date = input.date ?? today;
  if (date > today) throw new HttpError(400, "You can't check in for a future day.", { date: "Pick today or an earlier day." });

  const checkin = await prisma.habitCheckin.upsert({
    where: { goalId_checkDate: { goalId, checkDate: date } },
    create: { goalId, checkDate: date, note: input.note ?? null },
    update: input.note !== undefined ? { note: input.note } : {},
  });
  const dates = (await loadCheckinDates([goalId], today)).get(goalId) ?? [];
  return { checkin, goal: withComputed(goal, dates, today) };
}

export async function undoCheckIn(userId: string, goalId: string, date: Date) {
  await ownHabitGoal(userId, goalId);
  await prisma.habitCheckin.deleteMany({ where: { goalId, checkDate: date } });
}

export async function listCheckins(userId: string, goalId: string, from?: Date, to?: Date) {
  await ownHabitGoal(userId, goalId);
  const today = localDay(new Date());
  const end = to ?? today;
  const start = from ?? new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
  if (start > end) throw new HttpError(400, "'from' must be on or before 'to'.");
  return prisma.habitCheckin.findMany({
    where: { goalId, checkDate: { gte: start, lte: end } },
    orderBy: { checkDate: "asc" },
  });
}
