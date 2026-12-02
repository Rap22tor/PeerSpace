import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import type { GroupDetail } from "../../../shared/groupTypes";
import { fetchGroupById } from "../api/group";
import { useAuth } from "../auth/AuthContext";
import { getFormErrorMessage } from "../auth/errors";
import { ApiError } from "../backendRaw";
import { CommentsSection } from "../components/groupDetail/CommentsSection";
import { GroupHeader } from "../components/groupDetail/GroupHeader";
import { MembershipAction } from "../components/groupDetail/MembershipAction";
import { MembersSection } from "../components/groupDetail/MembersSection";
import { StudySessionsSection } from "../components/groupDetail/StudySessionsSection";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; group: GroupDetail }
  | { status: "notFound" }
  | { status: "error"; message: string };

function useGroupDetail(groupId: number): LoadState {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    fetchGroupById(groupId)
      .then((group) => {
        setState({ status: "ready", group });
      })
      .catch((error: unknown) => {
        if (
          error instanceof ApiError &&
          (error.status === 400 || error.status === 404)
        ) {
          setState({ status: "notFound" });
          return;
        }
        setState({ status: "error", message: getFormErrorMessage(error) });
      });
  }, [groupId]);

  return state;
}

export function GroupDetailPage() {
  const { id } = useParams();

  // without this check, "me" would call GET /api/groups/me
  if (id === undefined || !/^[1-9]\d*$/.test(id)) {
    return <GroupNotFound />;
  }

  // useGroupDetail relies on the key: a new id has to remount
  return <GroupDetailContent key={id} groupId={Number(id)} />;
}

function GroupDetailContent({ groupId }: { groupId: number }) {
  const state = useGroupDetail(groupId);
  const { user } = useAuth();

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

  return (
    <div className="space-y-6">
      <div>
        <BackLink />
      </div>

      <article className="rounded-xl border border-line shadow-xs">
        <GroupHeader group={group}>
          <MembershipAction
            groupId={group.group_id}
            isAdmin={isAdmin}
            membershipStatus={group.membership_status}
          />
        </GroupHeader>

        <div className="grid grid-cols-1 border-t border-line md:grid-cols-3">
          <div className="min-w-0 space-y-4 p-6 md:col-span-2">
            <StudySessionsSection groupId={group.group_id} isAdmin={isAdmin} />
            <CommentsSection
              groupId={group.group_id}
              currentUserId={user?.id}
              isMember={isMember}
              isAdmin={isAdmin}
            />
          </div>

          <aside className="min-w-0 border-t border-line p-6 md:border-t-0 md:border-l">
            <MembersSection
              members={group.members}
              maxCapacity={group.max_capacity}
            />
          </aside>
        </div>
      </article>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/"
      className="text-sm font-medium text-accent transition hover:underline"
    >
      &larr; Back to all groups
    </Link>
  );
}

function GroupNotFound() {
  return (
    <section className="rounded-xl border border-line p-6 shadow-xs">
      <h1 className="text-xl font-semibold">Group not found</h1>
      <p className="mt-2 text-sm text-muted">
        This group does not exist or is private and unavailable.
      </p>
      <div className="mt-4">
        <BackLink />
      </div>
    </section>
  );
}

function GroupLoadError({ message }: { message: string }) {
  return (
    <section
      role="alert"
      className="rounded-xl border border-danger/30 bg-danger-soft p-6 text-danger"
    >
      <h1 className="text-xl font-semibold">Could not load group</h1>
      <p className="mt-2 text-sm">{message}</p>
      <div className="mt-4">
        <BackLink />
      </div>
    </section>
  );
}
