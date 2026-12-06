import { Router } from "express";
import { serialize } from "../lib/serialize.js";
import { listLogsQuery, putLogSchema } from "../schemas/logs.js";
import { getWeek, putLog } from "../services/logs.js";

export const logsRouter = Router();

logsRouter.get("/", async (req, res) => {
  const { week_of } = listLogsQuery.parse(req.query);
  res.json(serialize(await getWeek(req.userId!, week_of)));
});

logsRouter.put("/", async (req, res) => {
  res.json({ log: serialize(await putLog(req.userId!, putLogSchema.parse(req.body))) });
});
