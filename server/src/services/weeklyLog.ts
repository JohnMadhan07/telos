/**
 * Pure helpers for the weekly log, kept apart from Prisma so they can be unit-tested.
 * Weeks run Sunday to Saturday and are named by their Sunday (week_of).
 */
import { addDays, weekOf } from "../lib/time.js";

/**
 * The week a review on `today` is about. The review happens on Sunday, when the new week
 * has only just begun, so on a Sunday it means the week that ended yesterday. On any other
 * day it means the week in progress (an early or mid-week review).
 */
export function reviewWeekOf(today: Date): Date {
  return today.getUTCDay() === 0 ? addDays(today, -7) : weekOf(today);
}

/** Any date names the week it falls in; weeks that haven't started yet can't be logged. */
export function resolveLogWeek(requested: Date, today: Date): { weekOf: Date } | { error: string } {
  const week = weekOf(requested);
  if (week > weekOf(today)) return { error: "That week hasn't started yet." };
  return { weekOf: week };
}

/** One entry per Active goal per week; an entry that already exists can still be edited. */
export function canLogGoal(goalStatus: string, hasEntry: boolean): string | null {
  if (goalStatus === "active" || hasEntry) return null;
  return "Only Active goals get a weekly entry.";
}

export function sumHours(logs: { hoursSpent: unknown }[]): number {
  return Math.round(logs.reduce((sum, l) => sum + Number(l.hoursSpent), 0) * 100) / 100;
}

export function averageScore(logs: { score: number }[]): number | null {
  if (logs.length === 0) return null;
  return Math.round((logs.reduce((s, l) => s + l.score, 0) / logs.length) * 10) / 10;
}
