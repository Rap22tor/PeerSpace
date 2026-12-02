import type { NextFunction, Request, Response } from "express";

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    res.status(401).json({ error: "Not signed in" });
    return;
  }
  next();
}

export function getUserId(req: Request): number {
  const userId = req.session.userId;
  if (userId === undefined) {
    throw new Error("getUserId was called on a route without requireAuth");
  }
  return userId;
}
