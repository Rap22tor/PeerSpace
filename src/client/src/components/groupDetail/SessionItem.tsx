import type { StudySession } from "../../../../shared/sessionTypes";
import { RowActionButton } from "./RowActionButton";

interface SessionItemProps {
  session: StudySession;
  canManage: boolean;
  onEdit: (sessionId: number) => void;
  onDelete: (sessionId: number) => void;
}

export function SessionItem({
  session,
  canManage,
  onEdit,
  onDelete,
}: SessionItemProps) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{session.title}</p>
        <p className="text-xs text-muted">
          {new Date(session.scheduled_at).toLocaleString()}
        </p>
        {session.meeting_link && (
          <a
            href={session.meeting_link}
            target="_blank"
            rel="noreferrer"
            className="block truncate text-xs text-accent hover:underline"
          >
            {session.meeting_link}
          </a>
        )}
      </div>

      {canManage && (
        <div className="flex shrink-0 items-center gap-2">
          <RowActionButton
            onClick={() => {
              onEdit(session.session_id);
            }}
          >
            Edit
          </RowActionButton>
          <RowActionButton
            tone="danger"
            onClick={() => {
              onDelete(session.session_id);
            }}
          >
            Delete
          </RowActionButton>
        </div>
      )}
    </li>
  );
}
