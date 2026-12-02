import express, { type ErrorRequestHandler, type RequestHandler } from "express";
import session from "express-session";
import { join } from "node:path";
import type { Db } from "./db/database";
import { authRouter } from "./routes/auth.routes";
import { groupRouter } from "./routes/group.routes";
import { membershipRouter } from "./routes/membership.routes";

// One session store per call. index.ts reuses the same instance for Socket.IO.
export function createSessionMiddleware(sessionSecret: string): RequestHandler {
  return session({
    name: "sid",
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax", secure: "auto" },
  });
}

// Factory instead of a module-level app. index.ts passes the database and the shared session middleware.
export function createApp(
  db: Db,
  sessionSecret: string,
  sessionMiddleware: RequestHandler = createSessionMiddleware(sessionSecret),
) {
  const app = express();

  app.use(express.json());
  app.use(sessionMiddleware);

  app.get("/api/health", (_req, res) => {
    const row = db.prepare("SELECT 1 AS ok").get() as { ok: number };
    res.json({ status: "ok", db: row.ok === 1 });
  });

  app.use("/api", authRouter(db));
  app.use("/api/groups", groupRouter(db));
  // join, join requests, leave and remove members
  app.use("/api/groups", membershipRouter(db));

  // Unknown API routes get JSON, not the React page.
  // TODO investiage
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  // Serve the built React app (npm start). Client-side routes fall back to index.html.
  // TODO investigate
  const clientDir = join(import.meta.dirname, "../../dist/client");
  app.use(express.static(clientDir));
  app.get("/{*splat}", (_req, res) => {
    res.sendFile(join(clientDir, "index.html"));
  });

  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    // Client errors from express.json() (invalid JSON, body too large) keep their 4xx status
    const status: unknown = (err as { status?: unknown }).status;
    if (typeof status === "number" && status >= 400 && status < 500) {
      const message = status === 413 ? "Request body is too large" : "Invalid request body";
      res.status(status).json({ error: message });
      return;
    }

    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  };
  app.use(errorHandler);

  return app;
}
