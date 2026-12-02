import { useState } from "react";
import type { ApprovedGroupMemberItem } from "../../../../shared/groupMemberTypes";
import { removeMember } from "../../api/group";
import { getFormErrorMessage } from "../../auth/errors";
import { useToast } from "../../toast/ToastContext";
import { Avatar } from "../Avatar";
import { ConfirmDialog } from "../ConfirmDialog";
import { RowActionButton } from "./RowActionButton";

interface MembersSectionProps {
  groupId: number;
  members: ApprovedGroupMemberItem[];
  maxCapacity: number;
  ownerId: number;
  canManage: boolean;
  onChanged: () => void; // callback
}

export function MembersSection({
  groupId,
  members,
  maxCapacity,
  ownerId,
  canManage,
  onChanged,
}: MembersSectionProps) {
  const { showToast } = useToast();
  // The member waiting for "are you sure?" before being removed
  const [memberToRemove, setMemberToRemove] =
    useState<ApprovedGroupMemberItem | null>(null);

  async function confirmRemove(member: ApprovedGroupMemberItem) {
    setMemberToRemove(null);
    try {
      await removeMember(groupId, member.user_id);
      showToast(`${member.username} was removed from the group.`);
      onChanged();
    } catch (err) {
      showToast(getFormErrorMessage(err));
    }
  }

  let removeMessage = "";
  if (memberToRemove !== null) {
    removeMessage = `Remove ${memberToRemove.username} from this group?`;
  }

  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-lg font-medium">Members</h2>
        <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-muted">
          {members.length}/{maxCapacity}
        </span>
      </div>

      {members.length === 0 ? (
        <p className="text-sm text-muted">No approved members yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {members.map((member) => {
            const canRemove = canManage && member.user_id !== ownerId;
            return (
              <MemberItem
                key={member.user_id}
                member={member}
                canRemove={canRemove}
                onRemove={() => {
                  setMemberToRemove(member);
                }}
              />
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={memberToRemove !== null}
        title="Remove member"
        message={removeMessage}
        confirmLabel="Remove"
        onConfirm={() => {
          if (memberToRemove !== null) {
            void confirmRemove(memberToRemove);
          }
        }}
        onClose={() => {
          setMemberToRemove(null);
        }}
      />
    </section>
  );
}

interface MemberItemProps {
  member: ApprovedGroupMemberItem;
  canRemove: boolean;
  onRemove: () => void;
}

function MemberItem({ member, canRemove, onRemove }: MemberItemProps) {
  return (
    <li className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar name={member.username} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{member.username}</p>
          <p className="text-xs text-muted">
            Joined {new Date(member.joined_at).toLocaleDateString()}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span
          className={`rounded-md border px-2 py-0.5 text-xs capitalize ${
            member.role === "admin"
              ? "border-accent/40 bg-accent/10 font-medium text-accent"
              : "border-line text-muted"
          }`}
        >
          {member.role}
        </span>
        {canRemove && (
          <RowActionButton tone="danger" onClick={onRemove}>
            Remove
          </RowActionButton>
        )}
      </div>
    </li>
  );
}
