import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Db } from "../../src/server/db/database";
import { openDb } from "../../src/server/db/database";
import { createApp } from "../../src/server/app";
import type {
  JoinRequestListResponse,
  MembershipStatusResponse,
} from "../../src/shared/groupMemberTypes";
import {
  addMembership,
  asRecord,
  createGroup,
  readValidationResponse,
  registerUser,
  type TestAgent,
} from "./helpers";

// Join, join requests, leave and remove: permissions and status codes.
describe("membership API", () => {
  let db: Db;
  let app: ReturnType<typeof createApp>;
  let owner: TestAgent;
  let member: TestAgent;
  let outsider: TestAgent;
  let ownerId: number;
  let memberId: number;
  let outsiderId: number;
  let publicGroupId: number;
  let privateGroupId: number;

  // A public and a private group, each with the owner (admin) and one member.
  beforeEach(async () => {
    db = openDb(":memory:");
    app = createApp(db, "x".repeat(32));
    owner = request.agent(app);
    member = request.agent(app);
    outsider = request.agent(app);

    ownerId = await registerUser(db, owner, "membership-owner");
    memberId = await registerUser(db, member, "membership-member");
    outsiderId = await registerUser(db, outsider, "membership-outsider");

    publicGroupId = createGroup(db, ownerId, "membership-public");
    privateGroupId = createGroup(db, ownerId, "membership-private", true);
    for (const groupId of [publicGroupId, privateGroupId]) {
      addMembership(db, groupId, ownerId, "admin", "approved");
      addMembership(db, groupId, memberId, "member", "approved");
    }
  });

  afterEach(() => {
    db.close();
  });

  // The user's membership status in a group, or undefined when there is no row.
  function getMembershipStatus(
    groupId: number,
    userId: number,
  ): string | undefined {
    const row = asRecord(
      db
        .prepare(
          "SELECT status FROM group_members WHERE group_id = ? AND user_id = ?",
        )
        .get(groupId, userId),
    );
    return typeof row?.status === "string" ? row.status : undefined;
  }

  function setCapacity(groupId: number, maxCapacity: number): void {
    db.prepare("UPDATE groups SET max_capacity = ? WHERE group_id = ?").run(
      maxCapacity,
      groupId,
    );
  }

  it("returns 401 to signed-out users", async () => {
    const join = await request(app).post(`/api/groups/${publicGroupId}/join`);
    expect(join.status).toBe(401);

    const requests = await request(app).get(
      `/api/groups/${privateGroupId}/requests`,
    );
    expect(requests.status).toBe(401);

    const remove = await request(app).delete(
      `/api/groups/${publicGroupId}/members/${memberId}`,
    );
    expect(remove.status).toBe(401);
  });

  it("returns 400 for malformed ids and 404 for unknown groups", async () => {
    const malformed = await outsider.post("/api/groups/abc/join");
    expect(malformed.status).toBe(400);
    expect(readValidationResponse(malformed.text).fields.id).toBeTypeOf(
      "string",
    );

    const malformedUser = await owner.delete(
      `/api/groups/${publicGroupId}/members/abc`,
    );
    expect(malformedUser.status).toBe(400);
    expect(
      readValidationResponse(malformedUser.text).fields.userId,
    ).toBeTypeOf("string");

    const unknown = await outsider.post("/api/groups/9999/join");
    expect(unknown.status).toBe(404);
  });

  it("makes you a member of a public group right away", async () => {
    const response = await outsider.post(`/api/groups/${publicGroupId}/join`);

    expect(response.status).toBe(201);
    expect((response.body as MembershipStatusResponse).status).toBe("approved");
    expect(getMembershipStatus(publicGroupId, outsiderId)).toBe("approved");
  });

  it("sends a join request for a private group", async () => {
    const response = await outsider.post(`/api/groups/${privateGroupId}/join`);

    expect(response.status).toBe(201);
    expect((response.body as MembershipStatusResponse).status).toBe("pending");
    expect(getMembershipStatus(privateGroupId, outsiderId)).toBe("pending");

    // A request is not a membership: the private group stays hidden.
    const detail = await outsider.get(`/api/groups/${privateGroupId}`);
    expect(detail.status).toBe(404);
  });

  it("returns 409 for members and for a second request", async () => {
    const alreadyMember = await member.post(
      `/api/groups/${publicGroupId}/join`,
    );
    expect(alreadyMember.status).toBe(409);

    expect(
      (await outsider.post(`/api/groups/${privateGroupId}/join`)).status,
    ).toBe(201);
    const secondRequest = await outsider.post(
      `/api/groups/${privateGroupId}/join`,
    );
    expect(secondRequest.status).toBe(409);
  });

  it("returns 409 when the group is full", async () => {
    // owner + member already fill a capacity of 2
    setCapacity(publicGroupId, 2);

    const response = await outsider.post(`/api/groups/${publicGroupId}/join`);

    expect(response.status).toBe(409);
    expect(getMembershipStatus(publicGroupId, outsiderId)).toBeUndefined();
  });

  it("lists join requests for admins only", async () => {
    await outsider.post(`/api/groups/${privateGroupId}/join`);

    const response = await owner.get(`/api/groups/${privateGroupId}/requests`);
    expect(response.status).toBe(200);
    const { requests } = response.body as JoinRequestListResponse;
    expect(
      requests.map((item) => {
        return item.username;
      }),
    ).toEqual(["membership-outsider"]);

    expect(
      (await member.get(`/api/groups/${privateGroupId}/requests`)).status,
    ).toBe(403);
    // The requester is not an approved member yet
    expect(
      (await outsider.get(`/api/groups/${privateGroupId}/requests`)).status,
    ).toBe(404);
  });

  it("lets an admin approve a request", async () => {
    await outsider.post(`/api/groups/${privateGroupId}/join`);

    const byMember = await member.post(
      `/api/groups/${privateGroupId}/requests/${outsiderId}/approve`,
    );
    expect(byMember.status).toBe(403);
    expect(getMembershipStatus(privateGroupId, outsiderId)).toBe("pending");

    const response = await owner.post(
      `/api/groups/${privateGroupId}/requests/${outsiderId}/approve`,
    );
    expect(response.status).toBe(200);
    expect((response.body as MembershipStatusResponse).status).toBe("approved");
    expect(getMembershipStatus(privateGroupId, outsiderId)).toBe("approved");

    // Now a member, so the private group can be opened
    expect((await outsider.get(`/api/groups/${privateGroupId}`)).status).toBe(
      200,
    );

    // There is no open request anymore
    const again = await owner.post(
      `/api/groups/${privateGroupId}/requests/${outsiderId}/approve`,
    );
    expect(again.status).toBe(404);
  });

  it("returns 409 when approving into a full group", async () => {
    await outsider.post(`/api/groups/${privateGroupId}/join`);
    setCapacity(privateGroupId, 2);

    const response = await owner.post(
      `/api/groups/${privateGroupId}/requests/${outsiderId}/approve`,
    );

    expect(response.status).toBe(409);
    expect(getMembershipStatus(privateGroupId, outsiderId)).toBe("pending");
  });

  it("lets members leave, but not the owner", async () => {
    const leave = await member.delete(
      `/api/groups/${publicGroupId}/members/${memberId}`,
    );
    expect(leave.status).toBe(204);
    expect(getMembershipStatus(publicGroupId, memberId)).toBeUndefined();

    const ownerLeaves = await owner.delete(
      `/api/groups/${publicGroupId}/members/${ownerId}`,
    );
    expect(ownerLeaves.status).toBe(409);
    expect(getMembershipStatus(publicGroupId, ownerId)).toBe("approved");

    // Not in the group, nothing to leave
    const notIn = await outsider.delete(
      `/api/groups/${publicGroupId}/members/${outsiderId}`,
    );
    expect(notIn.status).toBe(404);
  });

  it("lets an admin remove a member and decline a request", async () => {
    const remove = await owner.delete(
      `/api/groups/${publicGroupId}/members/${memberId}`,
    );
    expect(remove.status).toBe(204);
    expect(getMembershipStatus(publicGroupId, memberId)).toBeUndefined();

    await outsider.post(`/api/groups/${privateGroupId}/join`);
    const decline = await owner.delete(
      `/api/groups/${privateGroupId}/members/${outsiderId}`,
    );
    expect(decline.status).toBe(204);
    expect(getMembershipStatus(privateGroupId, outsiderId)).toBeUndefined();

    // Nobody left to remove
    const missing = await owner.delete(
      `/api/groups/${privateGroupId}/members/${outsiderId}`,
    );
    expect(missing.status).toBe(404);
  });

  it("forbids members to remove others and anyone to remove the owner", async () => {
    await outsider.post(`/api/groups/${publicGroupId}/join`);

    const byMember = await member.delete(
      `/api/groups/${publicGroupId}/members/${outsiderId}`,
    );
    expect(byMember.status).toBe(403);
    expect(getMembershipStatus(publicGroupId, outsiderId)).toBe("approved");

    // A second admin still can't remove the owner
    const secondAdmin = request.agent(app);
    const secondAdminId = await registerUser(
      db,
      secondAdmin,
      "membership-admin",
    );
    addMembership(db, publicGroupId, secondAdminId, "admin", "approved");

    const removeOwner = await secondAdmin.delete(
      `/api/groups/${publicGroupId}/members/${ownerId}`,
    );
    expect(removeOwner.status).toBe(403);
    expect(getMembershipStatus(publicGroupId, ownerId)).toBe("approved");
  });
});
