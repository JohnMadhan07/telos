import { z } from "zod";

const dateOnly = z.iso.date("Use a date like 2026-12-31.").transform((d) => new Date(`${d}T00:00:00.000Z`));
const dateTime = z.iso.datetime({ offset: true, message: "Use a date and time." }).transform((d) => new Date(d));
const text = (max = 500) => z.string().trim().min(1, "Required.").max(max);

export const goalStatus = z.enum(["active", "parked", "done", "dropped"]);
export const goalCategory = z.enum(["career", "learning", "income", "health", "personal"]);
export const trackingType = z.enum(["metric", "habit"]);

/** Fields any goal may carry; metric/habit specifics are checked below. */
const goalFields = {
  title: text(200),
  category: goalCategory,
  why: text(2000),
  metric: text(200).nullable(),
  targetValue: z.number().positive("Must be greater than 0.").nullable(),
  currentValue: z.number().min(0, "Can't be negative.").nullable(),
  dailyAction: text(200).nullable(),
  daysPerWeek: z.number().int().min(1, "1 to 7.").max(7, "1 to 7.").nullable(),
  deadline: dateOnly.nullable(),
  nextAction: text(500).nullable(),
  nextActionAt: dateTime.nullable(),
};

export const createGoalSchema = z
  .object({
    ...goalFields,
    trackingType,
    metric: goalFields.metric.optional(),
    targetValue: goalFields.targetValue.optional(),
    currentValue: goalFields.currentValue.optional(),
    dailyAction: goalFields.dailyAction.optional(),
    daysPerWeek: goalFields.daysPerWeek.optional(),
    deadline: goalFields.deadline.optional(),
    nextAction: goalFields.nextAction.optional(),
    nextActionAt: goalFields.nextActionAt.optional(),
  })
  .strict()
  .superRefine(requireTrackingFields);

export const updateGoalSchema = z
  .object(goalFields)
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Send at least one field to change.");

export const statusChangeSchema = z
  .object({
    status: goalStatus,
    reason: z.string().trim().max(2000).optional(),
    closeNote: text(2000).optional(),
    deadline: dateOnly.optional(),
    nextAction: text(500).optional(),
    nextActionAt: dateTime.optional(),
  })
  .strict();

export const listGoalsQuery = z.object({ status: goalStatus.optional() });

export const checkinBody = z
  .object({ date: dateOnly.optional(), note: z.string().trim().max(500).optional() })
  .strict();
export const checkinDateParam = z.object({ date: dateOnly });
export const checkinRangeQuery = z.object({ from: dateOnly.optional(), to: dateOnly.optional() });

type TrackingFields = {
  trackingType: "metric" | "habit";
  metric?: string | null;
  targetValue?: number | null;
  dailyAction?: string | null;
  daysPerWeek?: number | null;
};

/** Metric goals need a metric and a target; habit goals need a daily action and days per week. */
export function trackingFieldIssues(v: TrackingFields): Record<string, string> {
  const issues: Record<string, string> = {};
  const missing = (field: keyof TrackingFields) => v[field] === undefined || v[field] === null;
  if (v.trackingType === "metric") {
    if (missing("metric")) issues.metric = 'Metric goals need a metric, e.g. "km run".';
    if (missing("targetValue")) issues.targetValue = "Metric goals need a target greater than 0.";
  } else {
    if (missing("dailyAction")) issues.dailyAction = 'Habit goals need a daily action, e.g. "3 leads contacted".';
    if (missing("daysPerWeek")) issues.daysPerWeek = "Habit goals need days per week (1 to 7).";
  }
  return issues;
}

function requireTrackingFields(v: TrackingFields, ctx: z.RefinementCtx) {
  for (const [field, message] of Object.entries(trackingFieldIssues(v))) {
    ctx.addIssue({ code: "custom", path: [field], message });
  }
}
