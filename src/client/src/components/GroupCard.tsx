import { Link } from "react-router";
import type {
  GroupSummary,
  MembershipStatus,
} from "../../../shared/groupTypes";
import { parseTags } from "../utils/tags";
import { RowActionButton } from "./groupDetail/RowActionButton";
import { VisibilityBadge } from "./VisibilityBadge";

interface GroupCardProps {
  group: GroupSummary;
  memberCount: number;
  membershipStatus: MembershipStatus;
  onRequestJoin?: () => void;
}

export function GroupCard({
  group,
  memberCount,
  membershipStatus,
  onRequestJoin,
}: GroupCardProps) {
  const isPrivate = group.is_private === 1;
  const canViewDetails = !isPrivate || membershipStatus === "approved";
  const canRequestJoin = isPrivate && membershipStatus === null;
  const tags = parseTags(group.tags);

  let statusLabel: string | null = null;
  if (membershipStatus === "approved") {
    statusLabel = "You are a member";
  } else if (membershipStatus === "pending") {
    statusLabel = "Request sent";
  }

  const content = (
    <>
      <div>
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-lg leading-snug font-medium">{group.title}</h2>
          <VisibilityBadge isPrivate={isPrivate} />
        </div>

        {group.description && (
          <p className="mb-4 text-sm text-muted">{group.description}</p>
        )}

        {tags.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-1.5">
            {tags.map((tag) => {
              return (
                <span
                  key={tag}
                  className="rounded-md border border-current/15 px-2 py-0.5 text-xs text-muted"
                >
                  #{tag}
                </span>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex min-h-5 flex-wrap items-center justify-between gap-2 border-t border-current/10 pt-3 text-xs text-muted">
        <span>
          {canViewDetails ? `${memberCount}/${group.max_capacity} members` : ""}
        </span>

        {statusLabel && (
          <span className="font-medium text-current">{statusLabel}</span>
        )}

        {canRequestJoin && onRequestJoin !== undefined && (
          <RowActionButton onClick={onRequestJoin}>
            Request to join
          </RowActionButton>
        )}
      </div>
    </>
  );

  if (!canViewDetails) {
    return (
      <article className="flex h-full flex-col justify-between rounded-xl border border-current/15 p-5 shadow-xs">
        {content}
      </article>
    );
  }

  return (
    <Link
      to={`/groups/${group.group_id}`}
      className="flex h-full flex-col justify-between rounded-xl border border-current/15 p-5 shadow-xs transition hover:border-current/30"
    >
      {content}
    </Link>
  );
}
