import { useState } from "react";
import { useNavigate } from "react-router";
import type { GroupDetail } from "../../../../shared/groupTypes";
import { joinGroup, removeMember } from "../../api/group";
import { getFormErrorMessage } from "../../auth/errors";
import { useToast } from "../../toast/ToastContext";
import { Button } from "../Button";
import { ConfirmDialog } from "../ConfirmDialog";
import { AdminGroupActions } from "./AdminGroupActions";

interface MembershipActionProps {
  group: GroupDetail;
  currentUserId: number | undefined;
  isAdmin: boolean;
  isOwner: boolean;
  onChanged: () => void; // callback
}

export function MembershipAction({
  group,
  currentUserId,
  isAdmin,
  isOwner,
  onChanged,
}: MembershipActionProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);

  async function handleJoin() {
    setBusy(true);
    try {
      const status = await joinGroup(group.group_id);
      if (status === "approved") {
        showToast(`You joined “${group.title}”.`);
      } else {
        showToast(`Request to join “${group.title}” sent.`);
      }
      onChanged();
    } catch (err) {
      showToast(getFormErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleLeave() {
    setConfirmLeaveOpen(false);
    if (currentUserId === undefined) {
      return;
    }

    setBusy(true);
    try {
      await removeMember(group.group_id, currentUserId);
      showToast(`You left “${group.title}”.`);
      // A private group can't be opened anymore after leaving, so go back home.
      void navigate("/");
    } catch (err) {
      showToast(getFormErrorMessage(err));
      setBusy(false);
    }
  }

  if (isAdmin) {
    return (
      <AdminGroupActions
        group={group}
        isOwner={isOwner}
        onChanged={onChanged}
      />
    );
  }

  if (group.membership_status === "approved") {
    return (
      <div className="flex flex-col gap-2">
        <p className="rounded-md bg-success-soft px-3 py-2 text-center text-sm font-medium text-success">
          You are a member.
        </p>
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => {
            setConfirmLeaveOpen(true);
          }}
        >
          Leave group
        </Button>
        <ConfirmDialog
          open={confirmLeaveOpen}
          title="Leave group"
          message={`Do you want to leave “${group.title}”?`}
          confirmLabel="Leave group"
          onConfirm={() => {
            void handleLeave();
          }}
          onClose={() => {
            setConfirmLeaveOpen(false);
          }}
        />
      </div>
    );
  }

  if (group.membership_status === "pending") {
    return (
      <p className="rounded-md bg-warning-soft px-3 py-2 text-center text-sm font-medium text-warning">
        Request sent.
      </p>
    );
  }

  return (
    <Button
      type="button"
      disabled={busy}
      onClick={() => {
        void handleJoin();
      }}
    >
      {busy ? "Joining…" : "Join group"}
    </Button>
  );
}
