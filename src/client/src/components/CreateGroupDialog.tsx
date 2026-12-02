import { createGroup, type CreateGroupRequest } from "../api/group";
import type { GroupWithMembership } from "../../../shared/groupTypes";
import { Dialog } from "./Dialog";
import { GroupForm, type GroupFormValues } from "./GroupForm";

const EMPTY_GROUP: GroupFormValues = {
  title: "",
  description: "",
  tags: "",
  maxCapacity: "10",
  isPrivate: false,
};

interface CreateGroupDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (group: GroupWithMembership) => void; // callback
}

export function CreateGroupDialog({
  open,
  onClose,
  onCreated,
}: CreateGroupDialogProps) {
  async function handleCreate(input: CreateGroupRequest) {
    const group = await createGroup(input);
    onCreated?.(group);
    onClose();
  }

  return (
    <Dialog open={open} onClose={onClose} title="Create a group">
      <GroupForm
        initialValues={EMPTY_GROUP}
        submitLabel="Create group"
        submittingLabel="Creating…"
        onSubmit={handleCreate}
        onCancel={onClose}
      />
    </Dialog>
  );
}
