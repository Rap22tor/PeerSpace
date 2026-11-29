import { Db } from "../db/database";
import { CommentWithAuthor } from "../../shared/commentTypes";
import { CreateCommentInput } from "../../shared/commentTypes";

// Get group comments + its authors
export function getGroupComments(db: Db, groupId: number): CommentWithAuthor[] {
  const statement = db.prepare(`
    SELECT 
      c.comment_id, 
      c.content, 
      c.created_at, 
      u.user_id, 
      u.username
    FROM comments c
    JOIN users u ON c.user_id = u.user_id
    WHERE c.group_id = ?
    ORDER BY c.created_at ASC
  `);

  return statement.all(groupId) as CommentWithAuthor[];
}

export function addComment(db: Db, data: CreateCommentInput): number {
  const statement = db.prepare(`
    INSERT INTO comments (group_id, user_id, content)
    VALUES (?, ?, ?)
  `);
  const result = statement.run(data.groupId, data.userId, data.content);
  return Number(result.lastInsertRowid);
}

// Deletes a comment only when the requester is its author or an approved group admin.
export function deleteComment(
  db: Db,
  groupId: number,
  commentId: number,
  userId: number,
): number {
  const statement = db.prepare(`
    DELETE FROM comments
    WHERE comment_id = ? AND group_id = ?
      AND (
        user_id = ?
        OR EXISTS (
          SELECT 1
          FROM group_members
          WHERE group_members.group_id = comments.group_id
            AND group_members.user_id = ?
            AND group_members.role = 'admin'
            AND group_members.status = 'approved'
        )
      )
  `);

  // Returns zero when the comment is absent or the requester lacks permission.
  const result = statement.run(commentId, groupId, userId, userId);
  return result.changes;
}
