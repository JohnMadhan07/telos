import { z } from "zod";

const dateOnly = z.iso.date("Use a date like 2026-12-06.").transform((d) => new Date(`${d}T00:00:00.000Z`));
const optionalText = z
  .string()
  .trim()
  .max(2000)
  .nullable()
  .optional()
  .transform((v) => (v === "" ? null : v));

export const listLogsQuery = z.object({ week_of: dateOnly.optional() });

export const putLogSchema = z
  .object({
    goalId: z.uuid("Pick a goal."),
    weekOf: dateOnly,
    hoursSpent: z.number().min(0, "Can't be negative.").max(168, "A week has 168 hours."),
    finished: optionalText,
    blocker: optionalText,
    score: z.number().int("Whole numbers, 1 to 5.").min(1, "1 to 5.").max(5, "1 to 5."),
  })
  .strict();
