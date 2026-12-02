import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Db } from "../../src/server/db/database";
import { openDb } from "../../src/server/db/database";
import { createApp } from "../../src/server/app";
import {
  addMembership,
  asRecord,
  createGroup,
  readValidationResponse,
  registerUser,
} from "./helpers";

// Exercises the study-session API permissions, validation, and response shapes.
describe("study session API", () => {
  let db: Db;
  let app: ReturnType<typeof createApp>;
  let admin: ReturnType<typeof request.agent>;
  let member: ReturnType<typeof request.agent>;
  let pendingMember: ReturnType<typeof request.agent>;
  let outsider: ReturnType<typeof request.agent>;
  let adminId: number;
  let memberId: number;
  let pendingMemberId: number;
  let groupId: number;
  let otherGroupId: number;

  // Creates isolated users, groups, memberships, and signed-in test agents.
  beforeEach(async () => {
    db = openDb(":memory:");
    app = createApp(db, "x".repeat(32));
    admin = request.agent(app);
    member = request.agent(app);
    pendingMember = request.agent(app);
    outsider = request.agent(app);

    adminId = await registerUser(db, admin, "session-admin");
    memberId = await registerUser(db, member, "session-member");
    pendingMemberId = await registerUser(db, pendingMember, "session-pending");
    await registerUser(db, outsider, "session-outsider");

    groupId = createGroup(db, adminId, "session-group");
    otherGroupId = createGroup(db, adminId, "other-session-group");
    addMembership(db, groupId, adminId, "admin", "approved");
    addMembership(db, otherGroupId, adminId, "admin", "approved");
    addMembership(db, groupId, memberId, "member", "approved");
    addMembership(db, groupId, pendingMemberId, "member", "pending");
  });

  // Closes the isolated in-memory database after each test.
  afterEach(() => {
    db.close();
  });

  // Inserts a scheduled session directly for tests that need an existing record.
  function createSession(
    targetGroupId: number,
    title: string,
    scheduledAt: string,
  ): number {
    const result = db
      .prepare(
        `
        INSERT INTO sessions (group_id, title, scheduled_at)
        VALUES (?, ?, ?)
      `,
      )
      .run(targetGroupId, title, scheduledAt);

    return Number(result.lastInsertRowid);
  }

  // Reads a stored session title to verify rejected requests made no changes.
  function getStoredSessionTitle(sessionId: number): string | undefined {
    const row = asRecord(
      db
        .prepare("SELECT title FROM sessions WHERE session_id = ?")
        .get(sessionId),
    );
    return typeof row?.title === "string" ? row.title : undefined;
  }

  // Reads a session object from an API response after checking its field types.
  function readSession(value: unknown) {
    const session = asRecord(value);
    if (
      !session ||
      typeof session.session_id !== "number" ||
      typeof session.group_id !== "number" ||
      typeof session.title !== "string" ||
      typeof session.scheduled_at !== "string" ||
      (typeof session.meeting_link !== "string" &&
        session.meeting_link !== null) ||
      typeof session.created_at !== "string"
    ) {
      throw new Error("Invalid study session response");
    }

    return {
      session_id: session.session_id,
      group_id: session.group_id,
      title: session.title,
      scheduled_at: session.scheduled_at,
      meeting_link: session.meeting_link,
      created_at: session.created_at,
    };
  }

  // Parses a successful single-session JSON response.
  function readSessionResponse(responseText: string) {
    const body = asRecord(JSON.parse(responseText) as unknown);
    if (!body) {
      throw new Error("Invalid study session response");
    }
    return readSession(body.session);
  }

  // Parses a successful session-list response.
  function readSessionsResponse(responseText: string) {
    const body = asRecord(JSON.parse(responseText) as unknown);
    if (!body || !Array.isArray(body.sessions)) {
      throw new Error("Invalid study session list response");
    }
    return body.sessions.map(readSession);
  }

  // Requires authentication before any session list is returned.
  it("returns 401 to signed-out users", async () => {
    const response = await request(app).get(`/api/groups/${groupId}/sessions`);

    expect(response.status).toBe(401);
  });

  // Lists sessions by their actual instant and hides lists from non-approved users.
  it("lists sessions in time order for approved members only", async () => {
    const laterSessionId = createSession(
      groupId,
      "Later session",
      "2026-12-01T01:30:00Z",
    );
    const earlierSessionId = createSession(
      groupId,
      "Earlier session",
      "2026-12-01T10:00:00+09:00",
    );

    const response = await member.get(`/api/groups/${groupId}/sessions`);
    expect(response.status).toBe(200);
    expect(
      readSessionsResponse(response.text).map((session) => {
        return session.session_id;
      }),
    ).toEqual([earlierSessionId, laterSessionId]);

    expect(
      (await pendingMember.get(`/api/groups/${groupId}/sessions`)).status,
    ).toBe(404);
    expect((await outsider.get(`/api/groups/${groupId}/sessions`)).status).toBe(
      404,
    );
  });

  // Creates, replaces, and deletes a session as an approved group admin.
  it("supports admin session CRUD and preserves the submitted timezone", async () => {
    const createResponse = await admin
      .post(`/api/groups/${groupId}/sessions`)
      .send({
        title: "First session",
        scheduledAt: "2026-12-01T10:00:00+09:00",
        meetingLink: "https://example.com/meeting",
      });

    expect(createResponse.status).toBe(201);
    const createdSession = readSessionResponse(createResponse.text);
    expect(createdSession).toMatchObject({
      group_id: groupId,
      title: "First session",
      scheduled_at: "2026-12-01T10:00:00+09:00",
      meeting_link: "https://example.com/meeting",
    });

    const sessionId = createdSession.session_id;
    const updateResponse = await admin
      .put(`/api/groups/${groupId}/sessions/${sessionId}`)
      .send({
        title: "Updated session",
        scheduledAt: "2026-12-02T09:30:00-05:00",
      });

    expect(updateResponse.status).toBe(200);
    expect(readSessionResponse(updateResponse.text)).toMatchObject({
      session_id: sessionId,
      group_id: groupId,
      title: "Updated session",
      scheduled_at: "2026-12-02T09:30:00-05:00",
      meeting_link: null,
    });

    const deleteResponse = await admin.delete(
      `/api/groups/${groupId}/sessions/${sessionId}`,
    );
    expect(deleteResponse.status).toBe(204);
    expect(deleteResponse.text).toBe("");
  });

  // Rejects session writes by approved members who are not group admins.
  it("returns 403 when an approved non-admin attempts session writes", async () => {
    const sessionId = createSession(
      groupId,
      "Existing session",
      "2026-12-01T10:00:00+09:00",
    );

    expect(
      (
        await member.post(`/api/groups/${groupId}/sessions`).send({
          title: "New session",
          scheduledAt: "2026-12-02T10:00:00+09:00",
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await member.put(`/api/groups/${groupId}/sessions/${sessionId}`).send({
          title: "Changed session",
          scheduledAt: "2026-12-02T10:00:00+09:00",
        })
      ).status,
    ).toBe(403);
    expect(
      (await member.delete(`/api/groups/${groupId}/sessions/${sessionId}`))
        .status,
    ).toBe(403);
  });

  // Prevents a session from being updated or deleted through another group URL.
  it("returns 404 when a session does not belong to the URL group", async () => {
    const sessionId = createSession(
      groupId,
      "Original group session",
      "2026-12-01T10:00:00+09:00",
    );

    expect(
      (
        await admin
          .put(`/api/groups/${otherGroupId}/sessions/${sessionId}`)
          .send({
            title: "Wrong group",
            scheduledAt: "2026-12-02T10:00:00+09:00",
          })
      ).status,
    ).toBe(404);
    expect(
      (await admin.delete(`/api/groups/${otherGroupId}/sessions/${sessionId}`))
        .status,
    ).toBe(404);
    expect(getStoredSessionTitle(sessionId)).toBe("Original group session");
  });

  // Returns field-level validation errors for malformed bodies and route IDs.
  it("returns 400 with fields for invalid session input", async () => {
    const invalidBodyResponse = await admin
      .post(`/api/groups/${groupId}/sessions`)
      .send({
        title: " ",
        scheduledAt: "2026-12-01T10:00:00",
        meetingLink: "ftp://example.com",
      });

    expect(invalidBodyResponse.status).toBe(400);
    const invalidBody = readValidationResponse(invalidBodyResponse.text);
    expect(invalidBody.error).toBe("Invalid input");
    expect(invalidBody.fields.title).toBeTypeOf("string");
    expect(invalidBody.fields.scheduledAt).toBeTypeOf("string");
    expect(invalidBody.fields.meetingLink).toBeTypeOf("string");

    const invalidIdResponse = await admin.get("/api/groups/not-an-id/sessions");
    expect(invalidIdResponse.status).toBe(400);
    const invalidId = readValidationResponse(invalidIdResponse.text);
    expect(invalidId.error).toBe("Invalid input");
    expect(invalidId.fields.id).toBeTypeOf("string");

    const invalidSessionIdResponse = await admin
      .put(`/api/groups/${groupId}/sessions/not-an-id`)
      .send({
        title: "Valid title",
        scheduledAt: "2026-12-01T10:00:00+09:00",
      });
    expect(invalidSessionIdResponse.status).toBe(400);
    const invalidSessionId = readValidationResponse(
      invalidSessionIdResponse.text,
    );
    expect(invalidSessionId.error).toBe("Invalid input");
    expect(invalidSessionId.fields.sessionId).toBeTypeOf("string");
  });

  // Hides groups and sessions from non-members on session write requests.
  it("returns 404 for pending members and non-members on session creation", async () => {
    const payload = {
      title: "Unauthorized session",
      scheduledAt: "2026-12-01T10:00:00+09:00",
    };

    expect(
      (
        await pendingMember
          .post(`/api/groups/${groupId}/sessions`)
          .send(payload)
      ).status,
    ).toBe(404);
    expect(
      (await outsider.post(`/api/groups/${groupId}/sessions`).send(payload))
        .status,
    ).toBe(404);
  });
});
