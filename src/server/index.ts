import { createServer } from "node:http";
import { env } from "./env";
import { openDb } from "./db/database";
import { createApp, createSessionMiddleware } from "./app";
import { initRealtime } from "./realtime";

const db = openDb(env.DB_PATH);

// One session middleware for both HTTP and Socket.IO, so both read the same sessions.
const sessionMiddleware = createSessionMiddleware(env.SESSION_SECRET);
const app = createApp(db, env.SESSION_SECRET, sessionMiddleware);

// Socket.IO needs the raw HTTP server, so Express is mounted on it instead of calling app.listen().
const httpServer = createServer(app);
initRealtime(httpServer, sessionMiddleware, db);

httpServer.listen(env.PORT, () => {
  console.log(`Server running on http://localhost:${env.PORT}`);
});
