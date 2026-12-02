import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Db } from "../../src/server/db/database";
import { openDb } from "../../src/server/db/database";
import { createApp } from "../../src/server/app";
import {
  addMembership,
  createGroup,
  readValidationResponse,
  registerUser,
  type TestAgent,
} from "./helpers";

describe("group and comment status codes", () => {
  let db: Db;
  let admin: TestAgent;
  let author: TestAgent;
  let otherMember: TestAgent;
  let outsider: TestAgent;
  let authorId: number;
  let publicGroupId: number;
  let privateGroupId: number;
  let otherGroupId: number;

  // public + private group, each with admin, author and one more member
  beforeEach(async () => {
    db = openDb(":memory:");
    const app = createApp(db, "x".repeat(32));
    admin = request.agent(app);
    author = request.agent(app);
    otherMember = request.agent(app);
    outsider = request.agent(app);

    const adminId = await registerUser(db, admin, "status-admin");
    authorId = await registerUser(db, author, "status-author");
    const otherMemberId = await registerUser(db, otherMember, "status-member");
    await registerUser(db, outsider, "status-outsider");

    publicGroupId = createGroup(db, adminId, "status-public");
    privateGroupId = createGroup(db, adminId, "status-private", true);
    otherGroupId = createGroup(db, adminId, "status-other");

    addMembership(db, otherGroupId, adminId, "admin", "approved");
    for (const groupId of [publicGroupId, privateGroupId]) {
      addMembership(db, groupId, adminId, "admin", "approved");
      addMembership(db, groupId, authorId, "member", "approved");
      addMembership(db, groupId, otherMemberId, "member", "approved");
    }
  });

  afterEach(() => {
    db.close();
  });

  // insert a comment directly
  function createComment(groupId: number, userId: number): number {
    const result = db
      .prepare(
        "INSERT INTO comments (group_id, user_id, content) VALUES (?, ?, 'Hi')",
      )
      .run(groupId, userId);
    return Number(result.lastInsertRowid);
  }

  function commentExists(commentId: number): boolean {
    const row = db
      .prepare("SELECT 1 FROM comments WHERE comment_id = ?")
      .get(commentId);
    return row !== undefined;
  }

  it("returns 400 with fields for malformed ids", async () => {
    const groupResponse = await admin.get("/api/groups/abc");
    expect(groupResponse.status).toBe(400);
    expect(readValidationResponse(groupResponse.text).fields.id).toBeTypeOf(
      "string",
    );

    const commentsResponse = await admin.get("/api/groups/abc/comments");
    expect(commentsResponse.status).toBe(400);

    const commentIdResponse = await admin.delete(
      `/api/groups/${publicGroupId}/comments/abc`,
    );
    expect(commentIdResponse.status).toBe(400);
    expect(
      readValidationResponse(commentIdResponse.text).fields.commentId,
    ).toBeTypeOf("string");
  });

  it("deletes a comment for its author and for an admin", async () => {
    const ownCommentId = createComment(publicGroupId, authorId);
    const ownResponse = await author.delete(
      `/api/groups/${publicGroupId}/comments/${ownCommentId}`,
    );
    expect(ownResponse.status).toBe(204);
    expect(commentExists(ownCommentId)).toBe(false);

    const otherCommentId = createComment(publicGroupId, authorId);
    const adminResponse = await admin.delete(
      `/api/groups/${publicGroupId}/comments/${otherCommentId}`,
    );
    expect(adminResponse.status).toBe(204);
    expect(commentExists(otherCommentId)).toBe(false);
  });

  // public group: they can read the comment, just not delete it
  it("returns 403 when another reader deletes a comment", async () => {
    const commentId = createComment(publicGroupId, authorId);
    const url = `/api/groups/${publicGroupId}/comments/${commentId}`;

    expect((await otherMember.delete(url)).status).toBe(403);
    expect((await outsider.delete(url)).status).toBe(403);
    expect(commentExists(commentId)).toBe(true);
  });

  it("returns 404 when the comment is hidden, missing or in another group", async () => {
    const privateCommentId = createComment(privateGroupId, authorId);
    const hidden = await outsider.delete(
      `/api/groups/${privateGroupId}/comments/${privateCommentId}`,
    );
    expect(hidden.status).toBe(404);

    const missing = await admin.delete(
      `/api/groups/${publicGroupId}/comments/999999`,
    );
    expect(missing.status).toBe(404);

    const otherGroupCommentId = createComment(otherGroupId, authorId);
    const wrongGroup = await admin.delete(
      `/api/groups/${publicGroupId}/comments/${otherGroupCommentId}`,
    );
    expect(wrongGroup.status).toBe(404);
    expect(commentExists(otherGroupCommentId)).toBe(true);
  });
});
