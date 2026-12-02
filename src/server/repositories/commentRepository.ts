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

// Get the author of a comment (undefined if it's not in this group)
export function getCommentAuthorId(
  db: Db,
  groupId: number,
  commentId: number,
): number | undefined {
  const statement = db.prepare(`
    SELECT user_id FROM comments WHERE comment_id = ? AND group_id = ?
  `);
  const row = statement.get(commentId, groupId) as
    { user_id: number } | undefined;
  return row?.user_id;
}

// Delete a comment, the route checks who is allowed to
export function deleteComment(
  db: Db,
  groupId: number,
  commentId: number,
): number {
  const statement = db.prepare(`
    DELETE FROM comments WHERE comment_id = ? AND group_id = ?
  `);

  const result = statement.run(commentId, groupId);
  return result.changes;
}
