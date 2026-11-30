import type { CommentWithAuthor } from "../../../../shared/commentTypes";
import { SectionCard } from "../SectionCard";
import { AddCommentForm } from "./AddCommentForm";
import { CommentItem } from "./CommentItem";

interface CommentsSectionProps {
  groupId: number;
  currentUserId: number | undefined;
  isMember: boolean;
  isAdmin: boolean;
}

export function CommentsSection({
  groupId,
  currentUserId,
  isMember,
  isAdmin,
}: CommentsSectionProps) {
  // TODO: load from GET /api/groups/:id/comments once it exists.
  const comments: CommentWithAuthor[] = [];

  // authors can delete their own comments, admins can delete all of them
  function canDelete(comment: CommentWithAuthor) {
    return isAdmin || comment.user_id === currentUserId;
  }

  // Placeholders until the comment endpoints exist.
  function handleAddComment(content: string) {
    console.log("Add comment", { groupId, content });
  }

  function handleDeleteComment(commentId: number) {
    console.log("Delete comment", { groupId, commentId });
  }

  return (
    <SectionCard title="Comments">
      {comments.length === 0 ? (
        <p className="text-sm text-muted">No comments yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {comments.map((comment) => {
            return (
              <CommentItem
                key={comment.comment_id}
                comment={comment}
                canDelete={canDelete(comment)}
                onDelete={handleDeleteComment}
              />
            );
          })}
        </ul>
      )}

      {isMember && <AddCommentForm onSubmit={handleAddComment} />}
    </SectionCard>
  );
}
