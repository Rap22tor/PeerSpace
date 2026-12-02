import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import type { GroupDetail } from "../../../shared/groupTypes";
import { fetchGroupById } from "../api/group";
import { useAuth } from "../auth/AuthContext";
import { getFormErrorMessage } from "../auth/errors";
import { ApiError } from "../backendRaw";
import { CommentsSection } from "../components/groupDetail/CommentsSection";
import { GroupHeader } from "../components/groupDetail/GroupHeader";
import { JoinRequestsSection } from "../components/groupDetail/JoinRequestsSection";
import { MembershipAction } from "../components/groupDetail/MembershipAction";
import { MembersSection } from "../components/groupDetail/MembersSection";
import { StudySessionsSection } from "../components/groupDetail/StudySessionsSection";
import { useReload } from "../hooks/useReload";
import { useGroupRoom } from "../realtime/useGroupRoom";
import { useOwnMembershipChanged } from "../realtime/useOwnMembershipChanged";
import { useSocketEvent } from "../realtime/useSocketEvent";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; group: GroupDetail }
  | { status: "notFound" }
  | { status: "error"; message: string };

function useGroupDetail(groupId: number): {
  state: LoadState;
  reload: () => void;
} {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadCount, reload] = useReload();

  useEffect(() => {
    let cancelled = false;

    fetchGroupById(groupId)
      .then((group) => {
        if (!cancelled) {
          setState({ status: "ready", group });
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        if (error instanceof ApiError && (error.status === 400 || error.status === 404)) {
          setState({ status: "notFound" });
          return;
        }
        const message = getFormErrorMessage(error);
        // A failed reload in the background keeps the group that is already shown.
        setState((current) => {
          if (current.status === "ready") {
            return current;
          }
          return { status: "error", message };
        });
      });

    return () => {
      cancelled = true;
    };
  }, [groupId, reloadCount]);

  return { state, reload };
}

export function GroupDetailPage() {
  const { id } = useParams();

  if (id === undefined || !/^[1-9]\d*$/.test(id)) {
    return <GroupNotFound />;
  }

  return <GroupDetailContent key={id} groupId={Number(id)} />;
}

function GroupDetailContent({ groupId }: { groupId: number }) {
  const { state, reload } = useGroupDetail(groupId);
  const { user } = useAuth();

  useGroupRoom(groupId);

  // Reload the group when its details, its members or this user's membership change
  useSocketEvent("members changed", reload);
  useSocketEvent("group changed", reload);
  useOwnMembershipChanged(reload);

  if (state.status === "loading") {
    return (
      <section aria-busy="true">
        <p className="text-sm text-muted">Loading group details...</p>
      </section>
    );
  }
  if (state.status === "notFound") {
    return <GroupNotFound />;
  }
  if (state.status === "error") {
    return <GroupLoadError message={state.message} />;
  }

  const { group } = state;
  const isMember = group.membership_status === "approved";
  const isAdmin = group.members.some((member) => {
    return member.user_id === user?.id && member.role === "admin";
  });
  const isOwner = group.owner_id === user?.id;

  return (
    <div className="space-y-6">
      <div>
        <BackLink />
      </div>

      <article className="rounded-xl border border-line shadow-xs">
        <GroupHeader group={group}>
          <MembershipAction
            group={group}
            currentUserId={user?.id}
            isAdmin={isAdmin}
            isOwner={isOwner}
            onChanged={reload}
          />
        </GroupHeader>

        <div className="grid grid-cols-1 border-t border-line md:grid-cols-3">
          <div className="min-w-0 space-y-4 p-6 md:col-span-2">
            <StudySessionsSection groupId={group.group_id} isMember={isMember} isAdmin={isAdmin} />
            <CommentsSection groupId={group.group_id} currentUserId={user?.id} isMember={isMember} isAdmin={isAdmin} />
          </div>

          <aside className="min-w-0 space-y-8 border-t border-line p-6 md:border-t-0 md:border-l">
            {isAdmin && (
              <JoinRequestsSection groupId={group.group_id} isPrivate={group.is_private === 1} onApproved={reload} />
            )}
            <MembersSection
              groupId={group.group_id}
              members={group.members}
              maxCapacity={group.max_capacity}
              ownerId={group.owner_id}
              canManage={isAdmin}
              onChanged={reload}
            />
          </aside>
        </div>
      </article>
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/" className="text-sm font-medium text-accent transition hover:underline">
      &larr; Back to all groups
    </Link>
  );
}

function GroupNotFound() {
  return (
    <section className="rounded-xl border border-line p-6 shadow-xs">
      <h1 className="text-xl font-semibold">Group not found</h1>
      <p className="mt-2 text-sm text-muted">This group does not exist or is private and unavailable.</p>
      <div className="mt-4">
        <BackLink />
      </div>
    </section>
  );
}

function GroupLoadError({ message }: { message: string }) {
  return (
    <section role="alert" className="rounded-xl border border-danger/30 bg-danger-soft p-6 text-danger">
      <h1 className="text-xl font-semibold">Could not load group</h1>
      <p className="mt-2 text-sm">{message}</p>
      <div className="mt-4">
        <BackLink />
      </div>
    </section>
  );
}
