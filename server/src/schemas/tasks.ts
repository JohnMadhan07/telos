import { z } from "zod";

const dateOnly = z.iso.date("Use a date like 2026-12-31.").transform((d) => new Date(`${d}T00:00:00.000Z`));
export const taskStatus = z.enum(["todo", "doing", "done"]);

export const listTasksQuery = z.object({
  goal_id: z.uuid("Unknown goal.").optional(),
  status: taskStatus.optional(),
});

export const createTaskSchema = z
  .object({
    goalId: z.uuid("Pick a goal."),
    title: z.string().trim().min(1, "Required.").max(200),
    dueDate: dateOnly,
    status: taskStatus.optional(),
    estHours: z.number().min(0, "Can't be negative.").max(200).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .strict();

export const updateTaskSchema = z
  .object({
    goalId: z.uuid("Pick a goal."),
    title: z.string().trim().min(1, "Required.").max(200),
    dueDate: dateOnly,
    status: taskStatus,
    estHours: z.number().min(0, "Can't be negative.").max(200).nullable(),
    notes: z.string().trim().max(2000).nullable(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Send at least one field to change.");
