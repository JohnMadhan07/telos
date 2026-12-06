import { Router } from "express";
import { z } from "zod";
import { serialize } from "../lib/serialize.js";
import {
  checkinBody,
  checkinDateParam,
  checkinRangeQuery,
  createGoalSchema,
  listGoalsQuery,
  statusChangeSchema,
  updateGoalSchema,
} from "../schemas/goals.js";
import { checkIn, listCheckins, undoCheckIn } from "../services/checkins.js";
import { changeStatus, createGoal, getGoal, listGoals, updateGoal } from "../services/goals.js";

export const goalsRouter = Router();

const idParam = z.object({ id: z.uuid("Goal not found.") });

goalsRouter.get("/", async (req, res) => {
  const { status } = listGoalsQuery.parse(req.query);
  res.json({ goals: serialize(await listGoals(req.userId!, status)) });
});

goalsRouter.post("/", async (req, res) => {
  const goal = await createGoal(req.userId!, createGoalSchema.parse(req.body));
  res.status(201).json({ goal: serialize(goal) });
});

goalsRouter.get("/:id", async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json({ goal: serialize(await getGoal(req.userId!, id)) });
});

goalsRouter.patch("/:id", async (req, res) => {
  const { id } = idParam.parse(req.params);
  const goal = await updateGoal(req.userId!, id, updateGoalSchema.parse(req.body));
  res.json({ goal: serialize(goal) });
});

goalsRouter.post("/:id/status", async (req, res) => {
  const { id } = idParam.parse(req.params);
  const goal = await changeStatus(req.userId!, id, statusChangeSchema.parse(req.body));
  res.json({ goal: serialize(goal) });
});

// Habit check-ins

goalsRouter.post("/:id/checkins", async (req, res) => {
  const { id } = idParam.parse(req.params);
  const result = await checkIn(req.userId!, id, checkinBody.parse(req.body ?? {}));
  res.json(serialize(result));
});

goalsRouter.delete("/:id/checkins/:date", async (req, res) => {
  const { id, date } = idParam.extend(checkinDateParam.shape).parse(req.params);
  await undoCheckIn(req.userId!, id, date);
  res.status(204).end();
});

goalsRouter.get("/:id/checkins", async (req, res) => {
  const { id } = idParam.parse(req.params);
  const { from, to } = checkinRangeQuery.parse(req.query);
  res.json({ checkins: serialize(await listCheckins(req.userId!, id, from, to)) });
});
