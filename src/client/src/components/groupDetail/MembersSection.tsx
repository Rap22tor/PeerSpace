import type { ApprovedGroupMemberItem } from "../../../../shared/groupMemberTypes";
import { Avatar } from "../Avatar";

interface MembersSectionProps {
  members: ApprovedGroupMemberItem[];
  maxCapacity: number;
}

export function MembersSection({ members, maxCapacity }: MembersSectionProps) {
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
            return <MemberItem key={member.user_id} member={member} />;
          })}
        </ul>
      )}
    </section>
  );
}

function MemberItem({ member }: { member: ApprovedGroupMemberItem }) {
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
      <span
        className={`shrink-0 rounded-md border px-2 py-0.5 text-xs capitalize ${
          member.role === "admin"
            ? "border-accent/40 bg-accent/10 font-medium text-accent"
            : "border-line text-muted"
        }`}
      >
        {member.role}
      </span>
    </li>
  );
}
