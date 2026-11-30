import type { ReactNode } from "react";
import type { GroupSummary } from "../../../../shared/groupTypes";
import { parseTags } from "../../utils/tags";
import { VisibilityBadge } from "../VisibilityBadge";

interface GroupHeaderProps {
  group: GroupSummary;
  children: ReactNode;
}

export function GroupHeader({ group, children }: GroupHeaderProps) {
  const tags = parseTags(group.tags);

  return (
    <header className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="min-w-0 text-2xl font-semibold tracking-tight wrap-break-word">
            {group.title}
          </h1>
          <VisibilityBadge isPrivate={group.is_private === 1} />
        </div>

        {group.description && (
          <p className="mt-4 text-sm leading-relaxed wrap-break-word text-muted">
            {group.description}
          </p>
        )}

        {tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {tags.map((tag) => {
              return (
                <span
                  key={tag}
                  className="rounded-md border border-accent/25 bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent"
                >
                  #{tag}
                </span>
              );
            })}
          </div>
        )}
      </div>

      <div className="shrink-0 sm:w-44">{children}</div>
    </header>
  );
}
