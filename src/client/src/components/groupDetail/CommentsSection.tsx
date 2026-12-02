import { useEffect, useState } from "react";
import type { CommentWithAuthor } from "../../../../shared/commentTypes";
import { deleteComment, fetchComments } from "../../api/comment";
import { getFormErrorMessage } from "../../auth/errors";
import { useReload } from "../../hooks/useReload";
import { useSocketEvent } from "../../realtime/useSocketEvent";
import { useToast } from "../../toast/ToastContext";
import { SectionCard } from "../SectionCard";
import { AddCommentForm } from "./AddCommentForm";
import { CommentItem } from "./CommentItem";

interface CommentsSectionProps {
  groupId: number;
  currentUserId: number | undefined;
  isMember: boolean;
  isAdmin: boolean;
}

export function CommentsSection({ groupId, currentUserId, isMember, isAdmin }: CommentsSectionProps) {
  const { showToast } = useToast();
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadCount, reloadComments] = useReload();

  useEffect(() => {
    let cancelled = false;

    fetchComments(groupId)
      .then((loadedComments) => {
        if (!cancelled) {
          setErrorMessage(null);
          setComments(loadedComments);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMessage(getFormErrorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [groupId, reloadCount]);

  useSocketEvent("comments changed", reloadComments);

  // authors can delete their own comments, admins can delete all of them
  function canDelete(comment: CommentWithAuthor) {
    return isAdmin || comment.user_id === currentUserId;
  }

  async function handleDeleteComment(commentId: number) {
    try {
      await deleteComment(groupId, commentId);
      showToast("Comment deleted.");
      reloadComments();
    } catch (err) {
      showToast(getFormErrorMessage(err));
    }
  }

  return (
    <SectionCard title="Comments">
      {errorMessage !== null ? (
        <p className="text-sm text-danger">{errorMessage}</p>
      ) : isLoading ? (
        <p className="text-sm text-muted">Loading comments…</p>
      ) : comments.length === 0 ? (
        <p className="text-sm text-muted">No comments yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {comments.map((comment) => {
            return (
              <CommentItem
                key={comment.comment_id}
                comment={comment}
                canDelete={canDelete(comment)}
                onDelete={(commentId) => {
                  void handleDeleteComment(commentId);
                }}
              />
            );
          })}
        </ul>
      )}

      {isMember ? (
        <AddCommentForm groupId={groupId} onAdded={reloadComments} />
      ) : (
        <p className="mt-4 text-sm text-muted">Join the group to write a comment.</p>
      )}
    </SectionCard>
  );
}
