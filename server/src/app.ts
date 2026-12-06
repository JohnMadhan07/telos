import cookieParser from "cookie-parser";
import express from "express";
import { errorHandler, HttpError } from "./lib/errors.js";
import { authRouter } from "./routes/auth.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { goalsRouter } from "./routes/goals.js";
import { logsRouter } from "./routes/logs.js";
import { tasksRouter } from "./routes/tasks.js";
import { requireAuth } from "./middleware/requireAuth.js";

const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authRouter);

app.use("/api/dashboard", requireAuth, dashboardRouter);
app.use("/api/goals", requireAuth, goalsRouter);
app.use("/api/tasks", requireAuth, tasksRouter);

app.use("/api/logs", requireAuth, logsRouter);

app.use("/api", (_req, _res, next) => next(new HttpError(404, "Not found.")));
app.use(errorHandler);

export default app;
