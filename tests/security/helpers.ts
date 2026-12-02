import { expect } from "vitest";
import type request from "supertest";
import type { Db } from "../../src/server/db/database";

export type TestAgent = ReturnType<typeof request.agent>;

// Registers via the API (agent is signed in afterwards), returns the user id
export async function registerUser(
  db: Db,
  agent: TestAgent,
  username: string,
): Promise<number> {
  const response = await agent.post("/api/register").send({
    username,
    email: `${username}@example.com`,
    password: "Password123",
  });

  expect(response.status).toBe(201);
  const user = db
    .prepare("SELECT user_id FROM users WHERE username = ?")
    .get(username) as { user_id: number } | undefined;
  if (!user) {
    throw new Error("Registered test user could not be loaded");
  }
  return user.user_id;
}

// Inserts a group directly
export function createGroup(
  db: Db,
  ownerId: number,
  inviteCode: string,
  isPrivate = false,
): number {
  const result = db
    .prepare(
      `
      INSERT INTO groups (
        title, description, tags, is_private, max_capacity, invite_code, owner_id
      )
      VALUES (?, NULL, NULL, ?, 10, ?, ?)
    `,
    )
    .run("Study group", isPrivate ? 1 : 0, inviteCode, ownerId);

  return Number(result.lastInsertRowid);
}

// Inserts a membership directly
export function addMembership(
  db: Db,
  groupId: number,
  userId: number,
  role: "admin" | "member",
  status: "approved" | "pending",
): void {
  db.prepare(
    `
    INSERT INTO group_members (group_id, user_id, role, status)
    VALUES (?, ?, ?, ?)
  `,
  ).run(groupId, userId, role, status);
}

// Narrows parsed JSON to a plain object
export function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }
  return value as Record<string, unknown>;
}

// Parses a 400 body into error + fields
export function readValidationResponse(responseText: string) {
  const body = asRecord(JSON.parse(responseText) as unknown);
  const fields = body ? asRecord(body.fields) : undefined;
  if (!body || typeof body.error !== "string" || !fields) {
    throw new Error("Invalid validation error response");
  }

  const fieldMessages: Record<string, string> = {};
  for (const [name, message] of Object.entries(fields)) {
    if (typeof message !== "string") {
      throw new Error("Invalid validation field message");
    }
    fieldMessages[name] = message;
  }
  return { error: body.error, fields: fieldMessages };
}
