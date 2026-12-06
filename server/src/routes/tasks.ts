import { Router } from "express";
import { z } from "zod";
import { serialize } from "../lib/serialize.js";
import { createTaskSchema, listTasksQuery, updateTaskSchema } from "../schemas/tasks.js";
import { createTask, deleteTask, listTasks, updateTask } from "../services/tasks.js";

export const tasksRouter = Router();
const idParam = z.object({ id: z.uuid("Task not found.") });

tasksRouter.get("/", async (req, res) => {
  const { goal_id, status } = listTasksQuery.parse(req.query);
  res.json({ tasks: serialize(await listTasks(req.userId!, { goalId: goal_id, status })) });
});

tasksRouter.post("/", async (req, res) => {
  res.status(201).json({ task: serialize(await createTask(req.userId!, createTaskSchema.parse(req.body))) });
});

tasksRouter.patch("/:id", async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json({ task: serialize(await updateTask(req.userId!, id, updateTaskSchema.parse(req.body))) });
});

tasksRouter.delete("/:id", async (req, res) => {
  const { id } = idParam.parse(req.params);
  await deleteTask(req.userId!, id);
  res.status(204).end();
});
