import { randomBytes } from "node:crypto";
import { Router } from "express";
import { createCommentSchema } from "../../shared/commentSchemas";
import type {
  CommentListResponse,
  CreateCommentResponse,
} from "../../shared/commentTypes";
import {
  createGroupSchema,
  groupListQuerySchema,
  updateGroupSchema,
} from "../../shared/groupSchemas";
import {
  createStudySessionSchema,
  updateStudySessionSchema,
} from "../../shared/sessionSchemas";
import type {
  StudySessionListResponse,
  StudySessionResponse,
} from "../../shared/sessionTypes";
import type {
  CreateGroupResponse,
  GroupDetailResponse,
  GroupListResponse,
  GroupWithMembership,
  MyGroupsResponse,
  UpdateGroupResponse,
} from "../../shared/groupTypes";
import type { Db } from "../db/database";
import { getUserId, requireAuth } from "../middleware/requireAuth";
import {
  addGroup,
  deleteGroup,
  getGroups,
  getGroupWithUserMembership,
  getUserGroups,
  updateGroupMetadata,
} from "../repositories/groupRepository";
import { getGroupMembers } from "../repositories/groupMemberRepository";
import {
  addComment,
  deleteComment,
  getCommentAuthorId,
  getGroupComments,
} from "../repositories/commentRepository";
import {
  addStudySession,
  deleteStudySession,
  getGroupStudySession,
  getGroupStudySessions,
  updateStudySession,
} from "../repositories/sessionRepository";
import { parseBody } from "../validation/parseBody";
import { parseIdParam } from "../validation/params";

// Code for joining a group. Generated here, never taken from the client.
function generateInviteCode(): string {
  return randomBytes(8).toString("base64url");
}

// Returns a group when the authenticated user may access its comments.
function getGroupForCommentAccess(
  db: Db,
  groupId: number,
  userId: number,
): GroupWithMembership | undefined {
  // Loads the group together with the signed-in user's membership information
  const group = getGroupWithUserMembership(db, groupId, userId);
  if (!group) {
    return undefined;
  }

  // Private groups are visible to approved members only
  if (group.is_private === 1 && group.status !== "approved") {
    return undefined;
  }

  return group;
}

// Returns a group only when the signed-in user is an approved member.
function getApprovedSessionGroup(
  db: Db,
  groupId: number,
  userId: number,
): GroupWithMembership | undefined {
  // Loads the group together with the signed-in user's membership information.
  const group = getGroupWithUserMembership(db, groupId, userId);
  return group?.status === "approved" ? group : undefined;
}

// Group endpoints, mounted at /api/groups in app.ts (paths here are relative).
//
// Pattern for a new endpoint:
//   - input:  parseBody(schema, req.body | req.query) for bodies and query strings,
//             parseIdParam(req.params.groupId) for ids (both in ../validation/)
//   - user:   getUserId(req) from ../middleware/requireAuth. Never take an
//             owner or user id from the client.
//   - data:   a function from ../repositories/, scoped to that user where needed
//   - types:  put request and response types in src/shared/ and use them in
//             src/client/src/api/group.ts
export function groupRouter(db: Db): Router {
  const router = Router();

  // Every group route needs a signed-in user (401 otherwise).
  router.use(requireAuth);

  // GET /api/groups
  router.get("/", (req, res) => {
    const result = parseBody(groupListQuerySchema, req.query);
    if (!result.ok) {
      res.status(400).json({ error: "Invalid input", fields: result.fields });
      return;
    }

    const userId = getUserId(req);
    const { q, isPrivate } = result.value;
    const body: GroupListResponse = {
      groups: getGroups(db, userId, q, isPrivate),
    };
    res.status(200).json(body);
  });

  // GET /api/groups/me
  router.get("/me", (req, res) => {
    const userId = getUserId(req);
    const body: MyGroupsResponse = {
      groups: getUserGroups(db, userId),
    };
    res.status(200).json(body);
  });

  // POST /api/groups
  router.post("/", (req, res) => {
    const result = parseBody(createGroupSchema, req.body);
    if (!result.ok) {
      res.status(400).json({ error: "Invalid input", fields: result.fields });
      return;
    }

    // The owner always comes from the session, never from the request body.
    const userId = getUserId(req);
    const { title, description, tags, isPrivate, maxCapacity } = result.value;

    const groupId = addGroup(db, {
      title,
      description,
      tags,
      isPrivate: isPrivate ? 1 : 0,
      maxCapacity,
      inviteCode: generateInviteCode(),
      ownerId: userId,
    });

    const group = getGroupWithUserMembership(db, groupId, userId);
    if (group === undefined) {
      throw new Error(`Group ${groupId} was not found right after creating it`);
    }

    const body: CreateGroupResponse = { group };
    res.status(201).json(body);
  });

  // GET /api/groups/:id
  router.get("/:id", (req, res) => {
    // parseIdParam returns a positive integer or undefined.
    const groupId = parseIdParam(req.params.id);
    if (groupId === undefined) {
      res
        .status(400)
        .json({ error: "Invalid input", fields: { id: "Invalid group id" } });
      return;
    }

    const userId = getUserId(req);
    const groupRow = getGroupWithUserMembership(db, groupId, userId);
    if (!groupRow) {
      res.status(404).json({ error: "Group not found" });
      return;
    }

    // Private groups are visible only to approved members; return 404 otherwise.
    const isPrivate = groupRow.is_private === 1;
    const isApprovedMember = groupRow.status === "approved";
    if (isPrivate && !isApprovedMember) {
      res.status(404).json({ error: "Group not found" });
      return;
    }

    const members = getGroupMembers(db, groupRow.group_id);
    const { role: _role, status: _status, ...groupSummary } = groupRow;
    void _role;
    void _status;

    const body: GroupDetailResponse = {
      group: {
        ...groupSummary,
        member_count: members.length,
        members,
        membership_status: groupRow.status ?? null,
      },
    };

    res.status(200).json(body);
  });

  // PUT /api/groups/:id
  router.put("/:id", (req, res) => {
    const groupId = parseIdParam(req.params.id);
    if (groupId === undefined) {
      res
        .status(400)
        .json({ error: "Invalid input", fields: { id: "Invalid group id" } });
      return;
    }

    // Loads the group with the signed-in user's membership. Only approved admins may edit.
    const userId = getUserId(req);
    const group = getGroupWithUserMembership(db, groupId, userId);
    if (!group || group.status !== "approved") {
      res.status(404).json({ error: "Group not found" });
      return;
    }
    if (group.role !== "admin") {
      res.status(403).json({ error: "Only group admins can edit the group" });
      return;
    }

    // Same fields and rules as creating a group.
    const result = parseBody(updateGroupSchema, req.body);
    if (!result.ok) {
      res.status(400).json({ error: "Invalid input", fields: result.fields });
      return;
    }
    const { title, description, tags, isPrivate, maxCapacity } = result.value;

    // The capacity can't go below the number of members the group already has.
    const memberCount = getGroupMembers(db, group.group_id).length;
    if (maxCapacity < memberCount) {
      res.status(400).json({
        error: "Invalid input",
        fields: {
          maxCapacity: `Choose ${memberCount} or more, the group already has ${memberCount} members`,
        },
      });
      return;
    }

    updateGroupMetadata(db, group.group_id, {
      title,
      description,
      tags,
      maxCapacity,
      isPrivate: isPrivate ? 1 : 0,
    });

    const updatedGroup = getGroupWithUserMembership(db, group.group_id, userId);
    if (updatedGroup === undefined) {
      throw new Error(`Group ${group.group_id} not found after updating it`);
    }

    const body: UpdateGroupResponse = { group: updatedGroup };
    res.status(200).json(body);
  });

  // DELETE /api/groups/:id
  router.delete("/:id", (req, res) => {
    const groupId = parseIdParam(req.params.id);
    if (groupId === undefined) {
      res
        .status(400)
        .json({ error: "Invalid input", fields: { id: "Invalid group id" } });
      return;
    }

    const userId = getUserId(req);
    const group = getGroupWithUserMembership(db, groupId, userId);
    if (!group || group.status !== "approved") {
      res.status(404).json({ error: "Group not found" });
      return;
    }
    // Only the owner, so another admin can't delete someone else's group.
    if (group.owner_id !== userId) {
      res
        .status(403)
        .json({ error: "Only the group owner can delete the group" });
      return;
    }

    // Members, sessions and comments go too (ON DELETE CASCADE in schema.ts).
    deleteGroup(db, group.group_id);
    res.status(204).end();
  });

  // GET /api/groups/:id/comments
  router.get("/:id/comments", (req, res) => {
    // Parses the group ID from the route.
    const groupId = parseIdParam(req.params.id);
    if (groupId === undefined) {
      res
        .status(400)
        .json({ error: "Invalid input", fields: { id: "Invalid group id" } });
      return;
    }

    // Gets the signed-in user's ID from the server-side session.
    const userId = getUserId(req);
    // Ensures the group exists and is visible to this user.
    const group = getGroupForCommentAccess(db, groupId, userId);
    if (!group) {
      res.status(404).json({ error: "Group not found" });
      return;
    }

    // Returns comments with their authors in chronological order.
    const body: CommentListResponse = {
      comments: getGroupComments(db, group.group_id),
    };
    res.status(200).json(body);
  });

  // POST /api/groups/:id/comments
  router.post("/:id/comments", (req, res) => {
    // Parses the group ID from the route.
    const groupId = parseIdParam(req.params.id);
    if (groupId === undefined) {
      res
        .status(400)
        .json({ error: "Invalid input", fields: { id: "Invalid group id" } });
      return;
    }

    // Gets the signed-in user's ID from the server-side session.
    const userId = getUserId(req);
    // Ensures the group exists and is visible to this user.
    const group = getGroupForCommentAccess(db, groupId, userId);
    if (!group) {
      res.status(404).json({ error: "Group not found" });
      return;
    }

    // Allows comment creation only for approved group members.
    if (group.status !== "approved") {
      res
        .status(403)
        .json({ error: "You must be an approved member to comment" });
      return;
    }

    // Validates and trims the submitted comment text after access is confirmed.
    const result = parseBody(createCommentSchema, req.body);
    if (!result.ok) {
      res.status(400).json({ error: "Invalid input", fields: result.fields });
      return;
    }

    // Inserts the comment using the session user ID, never a body-supplied ID.
    const commentId = addComment(db, {
      groupId: group.group_id,
      userId,
      content: result.value.content,
    });
    const body: CreateCommentResponse = { commentId };
    res.status(201).json(body);
  });

  // DELETE /api/groups/:id/comments/:commentId
  router.delete("/:id/comments/:commentId", (req, res) => {
    // Parses the group ID from the route.
    const groupId = parseIdParam(req.params.id);
    if (groupId === undefined) {
      res
        .status(400)
        .json({ error: "Invalid input", fields: { id: "Invalid group id" } });
      return;
    }

    // Parses the comment ID from the route.
    const commentId = parseIdParam(req.params.commentId);
    if (commentId === undefined) {
      res.status(400).json({
        error: "Invalid input",
        fields: { commentId: "Invalid comment id" },
      });
      return;
    }

    // Gets the signed-in user's ID from the server-side session.
    const userId = getUserId(req);
    // Ensures the group exists and is visible to this user.
    const group = getGroupForCommentAccess(db, groupId, userId);
    if (!group) {
      res.status(404).json({ error: "Group not found" });
      return;
    }

    // Comment has to be in this group
    const authorId = getCommentAuthorId(db, group.group_id, commentId);
    if (authorId === undefined) {
      res.status(404).json({ error: "Comment not found" });
      return;
    }

    // Author or admin only
    const isAuthor = authorId === userId;
    const isAdmin = group.status === "approved" && group.role === "admin";
    if (!isAuthor && !isAdmin) {
      res.status(403).json({
        error:
          "Only the comment author or a group admin can delete this comment",
      });
      return;
    }

    deleteComment(db, group.group_id, commentId);
    res.status(204).end();
  });

  // GET /api/groups/:id/sessions
  router.get("/:id/sessions", (req, res) => {
    // Parses the group ID and reports malformed route input in the common format.
    const groupId = parseIdParam(req.params.id);
    if (groupId === undefined) {
      res
        .status(400)
        .json({ error: "Invalid input", fields: { id: "Invalid group id" } });
      return;
    }

    // Gets the signed-in user's ID from the server-side session.
    const userId = getUserId(req);
    // Requires an existing group and approved membership, including for public groups.
    const group = getApprovedSessionGroup(db, groupId, userId);
    if (!group) {
      res.status(404).json({ error: "Group not found" });
      return;
    }

    // Returns the group's sessions ordered by their scheduled instant.
    const body: StudySessionListResponse = {
      sessions: getGroupStudySessions(db, group.group_id),
    };
    res.status(200).json(body);
  });

  // POST /api/groups/:id/sessions
  router.post("/:id/sessions", (req, res) => {
    // Parses the group ID and reports malformed route input in the common format.
    const groupId = parseIdParam(req.params.id);
    if (groupId === undefined) {
      res
        .status(400)
        .json({ error: "Invalid input", fields: { id: "Invalid group id" } });
      return;
    }

    // Gets the signed-in user's ID from the server-side session.
    const userId = getUserId(req);
    // Requires an existing group and approved membership before checking write access.
    const group = getApprovedSessionGroup(db, groupId, userId);
    if (!group) {
      res.status(404).json({ error: "Group not found" });
      return;
    }

    // Allows writes only for approved group admins.
    if (group.role !== "admin") {
      res.status(403).json({ error: "Only group admins can manage sessions" });
      return;
    }

    // Validates the complete session payload.
    const result = parseBody(createStudySessionSchema, req.body);
    if (!result.ok) {
      res.status(400).json({ error: "Invalid input", fields: result.fields });
      return;
    }

    // Creates the session using the group ID from the URL.
    const sessionId = addStudySession(db, {
      groupId: group.group_id,
      ...result.value,
    });
    const createdSession = getGroupStudySession(db, group.group_id, sessionId);
    if (!createdSession) {
      throw new Error("Created study session could not be loaded");
    }

    const body: StudySessionResponse = { session: createdSession };
    res.status(201).json(body);
  });

  // PUT /api/groups/:id/sessions/:sessionId
  router.put("/:id/sessions/:sessionId", (req, res) => {
    // Parses both route IDs and reports malformed input in the common format.
    const groupId = parseIdParam(req.params.id);
    const sessionId = parseIdParam(req.params.sessionId);
    if (groupId === undefined || sessionId === undefined) {
      const fields: Record<string, string> = {};
      if (groupId === undefined) {
        fields.id = "Invalid group id";
      }
      if (sessionId === undefined) {
        fields.sessionId = "Invalid session id";
      }
      res.status(400).json({ error: "Invalid input", fields });
      return;
    }

    // Gets the signed-in user's ID from the server-side session.
    const userId = getUserId(req);
    // Requires an existing group and approved membership.
    const group = getApprovedSessionGroup(db, groupId, userId);
    if (!group) {
      res.status(404).json({ error: "Group not found" });
      return;
    }

    // Ensures the session belongs to this group before checking the admin role.
    const existingSession = getGroupStudySession(db, group.group_id, sessionId);
    if (!existingSession) {
      res.status(404).json({ error: "Study session not found" });
      return;
    }

    // Allows writes only for approved group admins.
    if (group.role !== "admin") {
      res.status(403).json({ error: "Only group admins can manage sessions" });
      return;
    }

    // Validates the complete replacement payload.
    const result = parseBody(updateStudySessionSchema, req.body);
    if (!result.ok) {
      res.status(400).json({ error: "Invalid input", fields: result.fields });
      return;
    }

    // Updates the session with both route IDs to prevent cross-group changes.
    const updatedRows = updateStudySession(
      db,
      group.group_id,
      existingSession.session_id,
      result.value,
    );
    if (updatedRows === 0) {
      res.status(404).json({ error: "Study session not found" });
      return;
    }

    const updatedSession = getGroupStudySession(
      db,
      group.group_id,
      existingSession.session_id,
    );
    if (!updatedSession) {
      res.status(404).json({ error: "Study session not found" });
      return;
    }

    const body: StudySessionResponse = { session: updatedSession };
    res.status(200).json(body);
  });

  // DELETE /api/groups/:id/sessions/:sessionId
  router.delete("/:id/sessions/:sessionId", (req, res) => {
    // Parses both route IDs and reports malformed input in the common format.
    const groupId = parseIdParam(req.params.id);
    const sessionId = parseIdParam(req.params.sessionId);
    if (groupId === undefined || sessionId === undefined) {
      const fields: Record<string, string> = {};
      if (groupId === undefined) {
        fields.id = "Invalid group id";
      }
      if (sessionId === undefined) {
        fields.sessionId = "Invalid session id";
      }
      res.status(400).json({ error: "Invalid input", fields });
      return;
    }

    // Gets the signed-in user's ID from the server-side session.
    const userId = getUserId(req);
    // Requires an existing group and approved membership.
    const group = getApprovedSessionGroup(db, groupId, userId);
    if (!group) {
      res.status(404).json({ error: "Group not found" });
      return;
    }

    // Ensures the session belongs to this group before checking the admin role.
    const existingSession = getGroupStudySession(db, group.group_id, sessionId);
    if (!existingSession) {
      res.status(404).json({ error: "Study session not found" });
      return;
    }

    // Allows writes only for approved group admins.
    if (group.role !== "admin") {
      res.status(403).json({ error: "Only group admins can manage sessions" });
      return;
    }

    // Deletes with both route IDs to prevent cross-group changes.
    const deletedRows = deleteStudySession(
      db,
      group.group_id,
      existingSession.session_id,
    );
    if (deletedRows === 0) {
      res.status(404).json({ error: "Study session not found" });
      return;
    }

    res.status(204).end();
  });

  return router;
}
