import { Router } from "express";
import type { JoinRequestListResponse, MembershipStatusResponse } from "../../shared/groupMemberTypes";
import type { Db } from "../db/database";
import { getUserId, requireAuth } from "../middleware/requireAuth";
import { getGroupWithUserMembership } from "../repositories/groupRepository";
import {
  addGroupMember,
  approveMember,
  getGroupMembers,
  getPendingRequests,
  removeGroupMember,
} from "../repositories/groupMemberRepository";
import { notifyGroup, notifyGroupAdminsOfRequests, notifyUser, removeUserFromGroupRoom } from "../realtime";
import { parseIdParam } from "../validation/params";

function isGroupFull(db: Db, groupId: number, maxCapacity: number): boolean {
  return getGroupMembers(db, groupId).length >= maxCapacity;
}

export function membershipRouter(db: Db): Router {
  const router = Router();

  // Every membership route needs a signed-in user (401 otherwise).
  router.use(requireAuth);

  // POST /api/groups/:id/join
  router.post("/:id/join", (req, res) => {
    const groupId = parseIdParam(req.params.id);
    if (groupId === undefined) {
      res.status(400).json({ error: "Invalid input", fields: { id: "Invalid group id" } });
      return;
    }

    // Loads the group together with the signed-in user's membership (if any).
    const userId = getUserId(req);
    const group = getGroupWithUserMembership(db, groupId, userId);
    if (!group) {
      res.status(404).json({ error: "Group not found" });
      return;
    }

    if (group.status === "approved") {
      res.status(409).json({ error: "You are already a member of this group" });
      return;
    }
    if (group.status === "pending") {
      res.status(409).json({ error: "You already sent a request to join this group" });
      return;
    }
    if (isGroupFull(db, group.group_id, group.max_capacity)) {
      res.status(409).json({ error: "This group is full" });
      return;
    }

    // Public groups: member right away. Private groups: an admin approves first.
    const status = group.is_private === 1 ? "pending" : "approved";
    addGroupMember(db, group.group_id, userId, "member", status);
    if (status === "pending") {
      notifyGroupAdminsOfRequests(db, group.group_id);
    } else {
      notifyGroup(group.group_id, "members changed");
    }

    const body: MembershipStatusResponse = { status };
    res.status(201).json(body);
  });

  // GET /api/groups/:id/requests
  router.get("/:id/requests", (req, res) => {
    const groupId = parseIdParam(req.params.id);
    if (groupId === undefined) {
      res.status(400).json({ error: "Invalid input", fields: { id: "Invalid group id" } });
      return;
    }

    // Only approved members get to see anything here, like the sessions routes.
    const userId = getUserId(req);
    const group = getGroupWithUserMembership(db, groupId, userId);
    if (!group || group.status !== "approved") {
      res.status(404).json({ error: "Group not found" });
      return;
    }
    if (group.role !== "admin") {
      res.status(403).json({ error: "Only group admins can see join requests" });
      return;
    }

    const body: JoinRequestListResponse = {
      requests: getPendingRequests(db, group.group_id),
    };
    res.status(200).json(body);
  });

  // POST /api/groups/:id/requests/:userId/approve
  router.post("/:id/requests/:userId/approve", (req, res) => {
    const groupId = parseIdParam(req.params.id);
    const targetUserId = parseIdParam(req.params.userId);
    if (groupId === undefined || targetUserId === undefined) {
      const fields: Record<string, string> = {};
      if (groupId === undefined) {
        fields.id = "Invalid group id";
      }
      if (targetUserId === undefined) {
        fields.userId = "Invalid user id";
      }
      res.status(400).json({ error: "Invalid input", fields });
      return;
    }

    const userId = getUserId(req);
    const group = getGroupWithUserMembership(db, groupId, userId);
    if (!group || group.status !== "approved") {
      res.status(404).json({ error: "Group not found" });
      return;
    }
    if (group.role !== "admin") {
      res.status(403).json({ error: "Only group admins can approve requests" });
      return;
    }

    // The request has to exist in this group.
    const target = getGroupWithUserMembership(db, group.group_id, targetUserId);
    if (!target || target.status !== "pending") {
      res.status(404).json({ error: "Join request not found" });
      return;
    }
    if (isGroupFull(db, group.group_id, group.max_capacity)) {
      res.status(409).json({ error: "This group is full" });
      return;
    }

    approveMember(db, group.group_id, targetUserId);
    notifyUser(targetUserId, "join request approved", { groupId: group.group_id });
    notifyGroupAdminsOfRequests(db, group.group_id);
    notifyGroup(group.group_id, "members changed");
    const body: MembershipStatusResponse = { status: "approved" };
    res.status(200).json(body);
  });

  // DELETE /api/groups/:id/members/:userId
  router.delete("/:id/members/:userId", (req, res) => {
    const groupId = parseIdParam(req.params.id);
    const targetUserId = parseIdParam(req.params.userId);
    if (groupId === undefined || targetUserId === undefined) {
      const fields: Record<string, string> = {};
      if (groupId === undefined) {
        fields.id = "Invalid group id";
      }
      if (targetUserId === undefined) {
        fields.userId = "Invalid user id";
      }
      res.status(400).json({ error: "Invalid input", fields });
      return;
    }

    const userId = getUserId(req);
    const group = getGroupWithUserMembership(db, groupId, userId);
    if (!group) {
      res.status(404).json({ error: "Group not found" });
      return;
    }

    // Case 1: the user leaves (or takes back their own request).
    if (targetUserId === userId) {
      if (!group.status) {
        res.status(404).json({ error: "You are not in this group" });
        return;
      }
      // The owner can't leave, otherwise the group would have no admin.
      if (group.owner_id === userId) {
        res.status(409).json({
          error: "The owner can't leave the group. Delete the group instead.",
        });
        return;
      }

      removeGroupMember(db, group.group_id, userId);
      // Notify before leaving the room, so the user's other tabs on this group reload too.
      if (group.status === "pending") {
        notifyGroupAdminsOfRequests(db, group.group_id);
      } else {
        notifyGroup(group.group_id, "members changed");
      }
      // Public groups can still be viewed after leaving, so only a private group's room is left.
      if (group.is_private === 1) {
        removeUserFromGroupRoom(userId, group.group_id);
      }
      res.status(204).end();
      return;
    }

    // Case 2: removing someone else is for approved admins only.
    if (group.status !== "approved") {
      res.status(404).json({ error: "Group not found" });
      return;
    }
    if (group.role !== "admin") {
      res.status(403).json({ error: "Only group admins can remove members" });
      return;
    }

    // The other user has to be a member (or have a request) in this group.
    const target = getGroupWithUserMembership(db, group.group_id, targetUserId);
    if (!target || !target.status) {
      res.status(404).json({ error: "Member not found" });
      return;
    }
    if (group.owner_id === targetUserId) {
      res.status(403).json({ error: "The group owner can't be removed" });
      return;
    }

    removeGroupMember(db, group.group_id, targetUserId);
    // Public groups can still be viewed by non-members, so only a private group's room is left.
    if (group.is_private === 1) {
      removeUserFromGroupRoom(targetUserId, group.group_id);
    }
    // Removing a pending request is a decline. Removing an approved member is a kick.
    if (target.status === "pending") {
      notifyUser(targetUserId, "join request declined", { groupId: group.group_id });
      notifyGroupAdminsOfRequests(db, group.group_id);
    } else {
      notifyUser(targetUserId, "kicked", { groupId: group.group_id, groupName: group.title });
      notifyGroup(group.group_id, "members changed");
    }
    res.status(204).end();
  });

  return router;
}
