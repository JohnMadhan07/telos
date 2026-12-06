import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { HttpError } from "../lib/errors.js";
import { clearSessionCookie, setSessionCookie } from "../lib/session.js";
import { requireAuth } from "../middleware/requireAuth.js";

export const authRouter = Router();

const credentials = z.object({
  email: z.email("Enter a valid email.").transform((e) => e.trim().toLowerCase()),
  password: z.string().min(8, "Use at least 8 characters."),
});

const publicUser = { id: true, email: true, weeklyHoursBudget: true, createdAt: true } as const;

/** Tells the login screen whether the one account exists yet. */
authRouter.get("/status", async (_req, res) => {
  const count = await prisma.user.count();
  res.json({ registrationOpen: count === 0 });
});

/** Create the account. Disabled once the first (only) user exists. */
authRouter.post("/register", async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.$transaction(async (tx) => {
    if ((await tx.user.count()) > 0) {
      throw new HttpError(403, "Registration is closed. This Telos already has its owner.");
    }
    return tx.user.create({ data: { email, passwordHash }, select: publicUser });
  });

  setSessionCookie(res, user.id);
  res.status(201).json({ user });
});

authRouter.post("/login", async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !ok) throw new HttpError(401, "Email or password is incorrect.");

  setSessionCookie(res, user.id);
  res.json({ user: { id: user.id, email: user.email, weeklyHoursBudget: user.weeklyHoursBudget, createdAt: user.createdAt } });
});

authRouter.post("/logout", (_req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId }, select: publicUser });
  if (!user) throw new HttpError(401, "Please log in.");
  res.json({ user });
});
