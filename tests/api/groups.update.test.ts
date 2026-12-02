import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/server/app";
import { openDb, type Db } from "../../src/server/db/database";
import type { UpdateGroupResponse } from "../../src/shared/groupTypes";
import {
  addMembership,
  createGroup,
  readValidationResponse,
  registerUser,
  type TestAgent,
} from "../security/helpers";

// Rows that belong to one group, per table. Fixed queries with a ? parameter.
const COUNT_QUERIES: Record<"groups" | "group_members" | "comments", string> = {
  groups: "SELECT COUNT(*) AS total FROM groups WHERE group_id = ?",
  group_members:
    "SELECT COUNT(*) AS total FROM group_members WHERE group_id = ?",
  comments: "SELECT COUNT(*) AS total FROM comments WHERE group_id = ?",
};

const VALID_UPDATE = {
  title: "Renamed group",
  description: "New description",
  tags: "databases, sql",
  isPrivate: true,
  maxCapacity: 5,
};

describe("PUT and DELETE /api/groups/:id", () => {
  let db: Db;
  let app: ReturnType<typeof createApp>;
  let owner: TestAgent;
  let member: TestAgent;
  let outsider: TestAgent;
  let groupId: number;

  // One public group with the owner (admin) and two members.
  beforeEach(async () => {
    db = openDb(":memory:");
    app = createApp(db, "x".repeat(32));
    owner = request.agent(app);
    member = request.agent(app);
    outsider = request.agent(app);
    const secondMember = request.agent(app);

    const ownerId = await registerUser(db, owner, "update-owner");
    const memberId = await registerUser(db, member, "update-member");
    const secondMemberId = await registerUser(db, secondMember, "update-second");
    await registerUser(db, outsider, "update-outsider");

    groupId = createGroup(db, ownerId, "update-group");
    addMembership(db, groupId, ownerId, "admin", "approved");
    addMembership(db, groupId, memberId, "member", "approved");
    addMembership(db, groupId, secondMemberId, "member", "approved");
  });

  afterEach(() => {
    db.close();
  });

  function getStoredGroup() {
    return db
      .prepare(
        "SELECT title, description, tags, is_private, max_capacity FROM groups WHERE group_id = ?",
      )
      .get(groupId);
  }

  function countRows(table: "groups" | "group_members" | "comments"): number {
    const row = db.prepare(COUNT_QUERIES[table]).get(groupId) as {
      total: number;
    };
    return row.total;
  }

  it("answers 401 without a session", async () => {
    expect(
      (await request(app).put(`/api/groups/${groupId}`).send(VALID_UPDATE))
        .status,
    ).toBe(401);
    expect((await request(app).delete(`/api/groups/${groupId}`)).status).toBe(
      401,
    );
  });

  it("lets an admin edit the group", async () => {
    const res = await owner.put(`/api/groups/${groupId}`).send(VALID_UPDATE);

    expect(res.status).toBe(200);
    expect((res.body as UpdateGroupResponse).group).toMatchObject({
      group_id: groupId,
      title: "Renamed group",
      is_private: 1,
      max_capacity: 5,
      role: "admin",
    });
    expect(getStoredGroup()).toEqual({
      title: "Renamed group",
      description: "New description",
      tags: "databases, sql",
      is_private: 1,
      max_capacity: 5,
    });
  });

  it("rejects invalid fields with 400", async () => {
    const res = await owner
      .put(`/api/groups/${groupId}`)
      .send({ ...VALID_UPDATE, title: "   " });

    expect(res.status).toBe(400);
    expect(readValidationResponse(res.text).fields.title).toBeTypeOf("string");
    expect(getStoredGroup()).toMatchObject({ title: "Study group" });
  });

  it("rejects a capacity below the current member count", async () => {
    const res = await owner
      .put(`/api/groups/${groupId}`)
      .send({ ...VALID_UPDATE, maxCapacity: 2 });

    expect(res.status).toBe(400);
    expect(readValidationResponse(res.text).fields.maxCapacity).toBeTypeOf(
      "string",
    );
    expect(getStoredGroup()).toMatchObject({ max_capacity: 10 });
  });

  it("returns 403 to members and 404 to outsiders on edit", async () => {
    expect(
      (await member.put(`/api/groups/${groupId}`).send(VALID_UPDATE)).status,
    ).toBe(403);
    expect(
      (await outsider.put(`/api/groups/${groupId}`).send(VALID_UPDATE)).status,
    ).toBe(404);
    expect(getStoredGroup()).toMatchObject({ title: "Study group" });
  });

  it("lets the owner delete the group with its members and comments", async () => {
    db.prepare(
      "INSERT INTO comments (group_id, user_id, content) SELECT group_id, owner_id, 'Hi' FROM groups WHERE group_id = ?",
    ).run(groupId);

    const res = await owner.delete(`/api/groups/${groupId}`);

    expect(res.status).toBe(204);
    expect(countRows("groups")).toBe(0);
    expect(countRows("group_members")).toBe(0);
    expect(countRows("comments")).toBe(0);
  });

  it("returns 403 to members and 404 to outsiders on delete", async () => {
    expect((await member.delete(`/api/groups/${groupId}`)).status).toBe(403);
    expect((await outsider.delete(`/api/groups/${groupId}`)).status).toBe(404);
    expect(countRows("groups")).toBe(1);
  });
});
