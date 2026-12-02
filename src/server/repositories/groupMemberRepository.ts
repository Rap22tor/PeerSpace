import { Db } from "../db/database";
import { ApprovedGroupMemberItem, PendingMembershipRequestItem } from "../../shared/groupMemberTypes";

// Get group members list (only 'approved' status)
export function getGroupMembers(db: Db, groupId: number): ApprovedGroupMemberItem[] {
  const statement = db.prepare(`
    SELECT 
      u.user_id, 
      u.username, 
      gm.role, 
      gm.joined_at
    FROM group_members gm
    JOIN users u ON gm.user_id = u.user_id
    WHERE gm.group_id = ? AND gm.status = 'approved'
    ORDER BY gm.joined_at ASC
  `);

  return statement.all(groupId) as ApprovedGroupMemberItem[];
}

// Get open join requests of a group (only 'pending' status), oldest first
export function getPendingRequests(db: Db, groupId: number): PendingMembershipRequestItem[] {
  const statement = db.prepare(`
    SELECT
      gm.membership_id,
      gm.group_id,
      u.user_id,
      u.username,
      gm.status,
      gm.joined_at
    FROM group_members gm
    JOIN users u ON gm.user_id = u.user_id
    WHERE gm.group_id = ? AND gm.status = 'pending'
    ORDER BY gm.joined_at ASC
  `);

  return statement.all(groupId) as PendingMembershipRequestItem[];
}

export function addGroupMember(
  db: Db,
  groupId: number,
  userId: number,
  role: "admin" | "member" = "member",
  status: "approved" | "pending" = "approved",
): number {
  const stmt = db.prepare(`
    INSERT INTO group_members (group_id, user_id, role, status)
    VALUES (?, ?, ?, ?)
  `);
  const result = stmt.run(groupId, userId, role, status);
  return Number(result.lastInsertRowid);
}

// Approve a join request. Scoped to the group, so a request of another group can't be approved.
// joined_at is set to the approval time (while pending, it is the time of the request).
export function approveMember(db: Db, groupId: number, userId: number): number {
  const statement = db.prepare(`
    UPDATE group_members
    SET status = 'approved', joined_at = strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')
    WHERE group_id = ? AND user_id = ? AND status = 'pending'
  `);
  return statement.run(groupId, userId).changes;
}

// Approved admins of a group. They are told when join requests change.
export function getAdminUserIds(db: Db, groupId: number): number[] {
  const statement = db.prepare(`
    SELECT user_id
    FROM group_members
    WHERE group_id = ? AND role = 'admin' AND status = 'approved'
  `);

  return (statement.all(groupId) as { user_id: number }[]).map((row) => {
    return row.user_id;
  });
}

// Decline new request OR remove a member from a group
export function removeGroupMember(db: Db, groupId: number, userId: number): number {
  const statement = db.prepare(`
    DELETE FROM group_members 
    WHERE group_id = ? AND user_id = ?
  `);
  return statement.run(groupId, userId).changes;
}
