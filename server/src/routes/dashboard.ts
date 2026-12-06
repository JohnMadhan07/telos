import { Router } from "express";
import { serialize } from "../lib/serialize.js";
import { getDashboard } from "../services/dashboard.js";

export const dashboardRouter = Router();

dashboardRouter.get("/", async (req, res) => {
  res.json(serialize(await getDashboard(req.userId!)));
});
