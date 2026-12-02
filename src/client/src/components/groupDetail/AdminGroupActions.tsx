import { useState } from "react";
import { useNavigate } from "react-router";
import type { GroupDetail } from "../../../../shared/groupTypes";
import { deleteGroup } from "../../api/group";
import { getFormErrorMessage } from "../../auth/errors";
import { useToast } from "../../toast/ToastContext";
import { Button } from "../Button";
import { ConfirmDialog } from "../ConfirmDialog";
import { EditGroupDialog } from "../EditGroupDialog";

interface AdminGroupActionsProps {
  group: GroupDetail;
  isOwner: boolean;
  onChanged: () => void; // callback after group edit
}

// "Edit group" for admins, plus "Delete group" for the owner.
export function AdminGroupActions({
  group,
  isOwner,
  onChanged,
}: AdminGroupActionsProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setConfirmDeleteOpen(false);
    setDeleting(true);
    try {
      await deleteGroup(group.group_id);
      showToast(`Group “${group.title}” deleted.`);
      void navigate("/");
    } catch (err) {
      showToast(getFormErrorMessage(err));
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        onClick={() => {
          setEditOpen(true);
        }}
      >
        Edit group
      </Button>

      {isOwner && (
        <Button
          type="button"
          variant="danger"
          disabled={deleting}
          onClick={() => {
            setConfirmDeleteOpen(true);
          }}
        >
          {deleting ? "Deleting…" : "Delete group"}
        </Button>
      )}

      <EditGroupDialog
        open={editOpen}
        group={group}
        onClose={() => {
          setEditOpen(false);
        }}
        onSaved={() => {
          showToast("Group updated.");
          onChanged();
        }}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete group"
        message={`Delete “${group.title}” with all its members, study sessions and comments? This can't be undone.`}
        confirmLabel="Delete group"
        onConfirm={() => {
          void handleDelete();
        }}
        onClose={() => {
          setConfirmDeleteOpen(false);
        }}
      />
    </div>
  );
}
