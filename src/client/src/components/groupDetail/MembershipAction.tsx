import type { MembershipStatus } from "../../../../shared/groupTypes";
import { Button } from "../Button";

interface MembershipActionProps {
  groupId: number;
  isAdmin: boolean;
  membershipStatus: MembershipStatus;
}

export function MembershipAction({
  groupId,
  isAdmin,
  membershipStatus,
}: MembershipActionProps) {
  // Placeholders until the edit page and the join endpoint exist.
  function handleEditGroup() {
    console.log("Edit group", { groupId });
  }

  function handleRequestJoin() {
    console.log("Request to join", { groupId });
  }

  if (isAdmin) {
    return (
      <Button type="button" onClick={handleEditGroup}>
        Edit Group
      </Button>
    );
  }
  if (membershipStatus === "approved") {
    return (
      <p className="rounded-md bg-success-soft px-3 py-2 text-center text-sm font-medium text-success">
        You are a member.
      </p>
    );
  }
  if (membershipStatus === "pending") {
    return (
      <p className="rounded-md bg-warning-soft px-3 py-2 text-center text-sm font-medium text-warning">
        Request sent.
      </p>
    );
  }
  return (
    <Button type="button" onClick={handleRequestJoin}>
      Request to Join
    </Button>
  );
}
