import type { CommentWithAuthor } from "../../../../shared/commentTypes";
import { Avatar } from "../Avatar";
import { RowActionButton } from "./RowActionButton";

interface CommentItemProps {
  comment: CommentWithAuthor;
  canDelete: boolean;
  onDelete: (commentId: number) => void;
}

export function CommentItem({
  comment,
  canDelete,
  onDelete,
}: CommentItemProps) {
  return (
    <li className="space-y-1.5 py-3 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <div className="flex items-center gap-2">
          <Avatar name={comment.username} />
          <span className="font-medium text-fg">{comment.username}</span>
        </div>

        <div className="flex items-center gap-3">
          <span>{new Date(comment.created_at).toLocaleString()}</span>
          {canDelete && (
            <RowActionButton
              tone="danger"
              onClick={() => {
                onDelete(comment.comment_id);
              }}
            >
              Delete
            </RowActionButton>
          )}
        </div>
      </div>
      <p className="pl-9 text-sm leading-relaxed wrap-break-word">
        {comment.content}
      </p>
    </li>
  );
}
