/**
 * Read-time computed fields from the spec. Nothing here is stored, so it can't go stale.
 * Pure functions: every input, including "today", is passed in.
 */
import { addDays, daysBetween, isoDay } from "../lib/time.js";

export type Pace = "on_track" | "slipping" | "behind";

export interface MetricInput {
  currentValue: number;
  targetValue: number;
  startDate: Date | null;
  deadline: Date | null;
}

export interface MetricComputed {
  progress: number;
  daysLeft: number | null;
  expected: number | null;
  pace: Pace | null;
}

const round = (n: number, dp = 3) => Math.round(n * 10 ** dp) / 10 ** dp;

/**
 * progress = min(1, current / target); days_left = deadline - today;
 * expected = (today - start) / (deadline - start);
 * pace: on_track if progress >= expected, slipping if within 0.15 below,
 * behind if more than 0.15 below, or under 7 days left with progress under 0.8.
 */
export function computeMetric(g: MetricInput, today: Date): MetricComputed {
  const progress = g.targetValue > 0 ? Math.max(0, Math.min(1, g.currentValue / g.targetValue)) : 0;
  if (!g.deadline || !g.startDate) return { progress: round(progress), daysLeft: null, expected: null, pace: null };

  const daysLeft = daysBetween(today, g.deadline);
  const span = daysBetween(g.startDate, g.deadline);
  const expected = span > 0 ? Math.max(0, Math.min(1, daysBetween(g.startDate, today) / span)) : 1;

  let pace: Pace;
  if (daysLeft < 7 && progress < 0.8) pace = "behind";
  else if (progress >= expected) pace = "on_track";
  else if (expected - progress <= 0.15) pace = "slipping";
  else pace = "behind";

  return { progress: round(progress), daysLeft, expected: round(expected), pace };
}

export interface HabitInput {
  daysPerWeek: number;
  /** Check-in dates (calendar days), any order. */
  checkins: Date[];
}

export interface HabitComputed {
  completionRate: number;
  currentStreak: number;
  doneToday: boolean;
  pace: Pace;
  /** Oldest first: the last 14 days including today, for the dot strip. */
  last14: { date: string; done: boolean }[];
}

/**
 * completion_rate = check-ins in the last 14 days / (days_per_week x 2), capped at 1.
 * pace: on_track at 0.8 or more, slipping from 0.6 to 0.79, behind under 0.6.
 *
 * current_streak counts check-ins on consecutive planned days back from today. Days
 * aren't assigned to weekdays, so a goal planned for N days a week gets 7 - N rest
 * days in each 7-day block counted back from today; the streak ends at the first block
 * with more misses than that. An empty today doesn't break the streak (the day isn't over).
 */
export function computeHabit(g: HabitInput, today: Date): HabitComputed {
  const done = new Set(g.checkins.map(isoDay));
  const doneToday = done.has(isoDay(today));

  const last14 = Array.from({ length: 14 }, (_, i) => {
    const d = addDays(today, i - 13);
    return { date: isoDay(d), done: done.has(isoDay(d)) };
  });
  const hits = last14.filter((d) => d.done).length;
  const completionRate = Math.min(1, hits / (g.daysPerWeek * 2));

  const restPerWeek = 7 - g.daysPerWeek;
  let streak = 0;
  let misses = 0;
  let cursor = doneToday ? today : addDays(today, -1);
  const oldest = g.checkins.reduce((min, d) => (d < min ? d : min), today);
  for (let i = 0; cursor >= oldest; i++, cursor = addDays(cursor, -1)) {
    if (i % 7 === 0) misses = 0;
    if (done.has(isoDay(cursor))) streak++;
    else if (++misses > restPerWeek) break;
  }

  const pace: Pace = completionRate >= 0.8 ? "on_track" : completionRate >= 0.6 ? "slipping" : "behind";
  return { completionRate: round(completionRate), currentStreak: streak, doneToday, pace, last14 };
}
