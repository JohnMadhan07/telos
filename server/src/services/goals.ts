import type { z } from "zod";
import { prisma } from "../db.js";
import { Prisma, type Goal } from "../generated/prisma/client.js";
import { HttpError } from "../lib/errors.js";
import type { createGoalSchema, statusChangeSchema, updateGoalSchema } from "../schemas/goals.js";
import { trackingFieldIssues } from "../schemas/goals.js";
import { localDay, monthStartInstant } from "../lib/time.js";
import { checkStatusChange, hoursUntilActivatable, isStarterGoal, type GoalStatus } from "./goalRules.js";
import { withComputedAll } from "./goalView.js";

type CreateGoal = z.output<typeof createGoalSchema>;
type UpdateGoal = z.output<typeof updateGoalSchema>;
type StatusChange = z.output<typeof statusChangeSchema>;

/** Load one of the user's goals, or 404 (another user's goal looks the same as a missing one). */
async function findOwnGoal(tx: Prisma.TransactionClient, userId: string, id: string) {
  const goal = await tx.goal.findFirst({ where: { id, userId } });
  if (!goal) throw new HttpError(404, "Goal not found.");
  return goal;
}

export async function listGoals(userId: string, status?: GoalStatus) {
  const goals = await prisma.goal.findMany({
    where: { userId, ...(status ? { status } : {}) },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
  });
  return withComputedAll(goals, localDay(new Date()));
}

export async function getGoal(userId: string, id: string) {
  const goal = await prisma.goal.findFirst({
    where: { id, userId },
    include: {
      tasks: { orderBy: [{ dueDate: "asc" }] },
      weeklyLogs: { orderBy: { weekOf: "desc" } },
      statusEvents: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!goal) throw new HttpError(404, "Goal not found.");
  const now = new Date();
  const facts = await starterFacts(prisma, userId, goal.id);
  const starter = isStarterGoal(facts.everActivatedCount, facts.wasEverActive);
  const [withComputed] = await withComputedAll([goal], localDay(now));
  return {
    ...withComputed,
    hoursUntilActivatable: goal.status === "parked" ? hoursUntilActivatable(goal.parkedAt, now, starter) : null,
    skipsCoolingOff: goal.status === "parked" && starter,
  };
}

/** New goals always start Parked (which starts the 48-hour cooling-off) and get the next G-code. */
export async function createGoal(userId: string, input: CreateGoal) {
  return prisma.$transaction(
    async (tx) => {
      const codes = await tx.goal.findMany({ where: { userId }, select: { code: true } });
      const next = codes.reduce((max, g) => Math.max(max, Number(g.code.replace(/^G/, "")) || 0), 0) + 1;
      const now = new Date();
      const goal = await tx.goal.create({
        data: {
          ...input,
          currentValue: input.trackingType === "metric" ? (input.currentValue ?? 0) : null,
          userId,
          code: `G${next}`,
          status: "parked",
          parkedAt: now,
        },
      });
      await tx.goalStatusEvent.create({
        data: { goalId: goal.id, fromStatus: null, toStatus: "parked", reason: "Created" },
      });
      return goal;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

/** Edit fields (not status). An Active goal must keep its plan fields filled in. */
export async function updateGoal(userId: string, id: string, input: UpdateGoal) {
  return prisma.$transaction(async (tx) => {
    const goal = await findOwnGoal(tx, userId, id);
    const merged = { ...plain(goal), ...input };

    const issues = trackingFieldIssues(merged);
    if (merged.status === "active") {
      if (!merged.nextAction) issues.nextAction = "An Active goal needs a next action.";
      if (!merged.nextActionAt) issues.nextActionAt = "An Active goal needs a day and time for its next action.";
      if (merged.trackingType === "metric" && !merged.deadline) issues.deadline = "An Active metric goal needs a deadline.";
      if (merged.deadline && merged.startDate && merged.deadline <= merged.startDate) {
        issues.deadline = "The deadline must be after the start date.";
      }
    }
    if (Object.keys(issues).length) throw new HttpError(400, "Please check the highlighted fields.", issues);

    return tx.goal.update({ where: { id: goal.id }, data: input });
  });
}

/**
 * Change status, applying every rule in one serializable transaction:
 * cap, cooling-off, swap limit, required fields, and the audit row.
 */
export async function changeStatus(userId: string, id: string, input: StatusChange) {
  return prisma.$transaction(
    async (tx) => {
      const goal = await findOwnGoal(tx, userId, id);
      const now = new Date();
      const to = input.status;

      const next = {
        ...plain(goal),
        deadline: input.deadline ?? goal.deadline,
        nextAction: input.nextAction ?? goal.nextAction,
        nextActionAt: input.nextActionAt ?? goal.nextActionAt,
        closeNote: input.closeNote ?? goal.closeNote,
      };

      const [otherActiveCount, monthEvents, starter] = await Promise.all([
        tx.goal.count({ where: { userId, status: "active", id: { not: goal.id } } }),
        tx.goalStatusEvent.findMany({
          where: { goal: { userId }, createdAt: { gte: monthStartInstant(now) } },
          select: { goalId: true, fromStatus: true, toStatus: true, createdAt: true },
        }),
        starterFacts(tx, userId, goal.id),
      ]);

      const today = localDay(now);
      const violation = checkStatusChange({
        goalId: goal.id,
        goal: next,
        to,
        otherActiveCount,
        monthEvents,
        now,
        today,
        ...starter,
      });
      if (violation) throw new HttpError(409, violation);

      const updated = await tx.goal.update({
        where: { id: goal.id },
        data: {
          status: to,
          deadline: next.deadline,
          nextAction: next.nextAction,
          nextActionAt: next.nextActionAt,
          closeNote: next.closeNote,
          ...(to === "active" ? { startDate: today } : {}),
          ...(to === "parked" ? { parkedAt: now } : {}),
        },
      });
      await tx.goalStatusEvent.create({
        data: { goalId: goal.id, fromStatus: goal.status, toStatus: to, reason: input.reason ?? input.closeNote ?? null },
      });
      return updated;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

/** How many other goals have ever been Active, and whether this one has: drives the starter waiver. */
export async function starterFacts(tx: Prisma.TransactionClient, userId: string, goalId: string) {
  const activated = await tx.goalStatusEvent.findMany({
    where: { goal: { userId }, toStatus: "active" },
    distinct: ["goalId"],
    select: { goalId: true },
  });
  return {
    everActivatedCount: activated.filter((e) => e.goalId !== goalId).length,
    wasEverActive: activated.some((e) => e.goalId === goalId),
  };
}

/** Goal row with Decimals as numbers, for rule checks. */
function plain(goal: Goal) {
  return {
    ...goal,
    targetValue: goal.targetValue === null ? null : Number(goal.targetValue),
    currentValue: goal.currentValue === null ? null : Number(goal.currentValue),
  };
}
