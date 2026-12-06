import type { RequestHandler } from "express";
import { HttpError } from "../lib/errors.js";
import { SESSION_COOKIE, verifySession } from "../lib/session.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

/** Every route except auth requires a valid session; handlers scope queries to req.userId. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = req.cookies?.[SESSION_COOKIE];
  const userId = token ? verifySession(token) : null;
  if (!userId) return next(new HttpError(401, "Please log in."));
  req.userId = userId;
  next();
};
