import type { z } from "zod";
import { prisma } from "../db.js";
import { HttpError } from "../lib/errors.js";
import type { createTaskSchema, updateTaskSchema } from "../schemas/tasks.js";

type CreateTask = z.output<typeof createTaskSchema>;
type UpdateTask = z.output<typeof updateTaskSchema>;
type TaskStatus = "todo" | "doing" | "done";

const goalSummary = { select: { id: true, code: true, title: true, status: true } } as const;

async function assertOwnGoal(userId: string, goalId: string) {
  const goal = await prisma.goal.findFirst({ where: { id: goalId, userId }, select: { id: true } });
  if (!goal) throw new HttpError(404, "Goal not found.");
}

async function findOwnTask(userId: string, id: string) {
  const task = await prisma.task.findFirst({ where: { id, goal: { userId } } });
  if (!task) throw new HttpError(404, "Task not found.");
  return task;
}

/** Open tasks first by due date, then finished ones (most recent first). */
export async function listTasks(userId: string, filter: { goalId?: string; status?: TaskStatus }) {
  const tasks = await prisma.task.findMany({
    where: { goal: { userId }, ...(filter.goalId ? { goalId: filter.goalId } : {}), ...(filter.status ? { status: filter.status } : {}) },
    include: { goal: goalSummary },
    orderBy: [{ dueDate: "asc" }, { title: "asc" }],
  });
  return [...tasks.filter((t) => t.status !== "done"), ...tasks.filter((t) => t.status === "done").reverse()];
}

export async function createTask(userId: string, input: CreateTask) {
  await assertOwnGoal(userId, input.goalId);
  return prisma.task.create({
    data: { ...input, completedAt: input.status === "done" ? new Date() : null },
    include: { goal: goalSummary },
  });
}

/** completed_at is set when a task becomes done and cleared if it's reopened. */
export async function updateTask(userId: string, id: string, input: UpdateTask) {
  const task = await findOwnTask(userId, id);
  if (input.goalId && input.goalId !== task.goalId) await assertOwnGoal(userId, input.goalId);
  const completedAt =
    input.status === undefined ? undefined : input.status === "done" ? (task.completedAt ?? new Date()) : null;
  return prisma.task.update({
    where: { id },
    data: { ...input, ...(completedAt !== undefined ? { completedAt } : {}) },
    include: { goal: goalSummary },
  });
}

export async function deleteTask(userId: string, id: string) {
  await findOwnTask(userId, id);
  await prisma.task.delete({ where: { id } });
}
