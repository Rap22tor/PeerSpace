import { updateGroup, type UpdateGroupRequest } from "../api/group";
import type { GroupDetail } from "../../../shared/groupTypes";
import { Dialog } from "./Dialog";
import { GroupForm, type GroupFormValues } from "./GroupForm";

interface EditGroupDialogProps {
  open: boolean;
  group: GroupDetail;
  onClose: () => void; 
  onSaved: () => void;
}

export function EditGroupDialog({
  open,
  group,
  onClose,
  onSaved,
}: EditGroupDialogProps) {
  const initialValues: GroupFormValues = {
    title: group.title,
    description: group.description ?? "",
    tags: group.tags ?? "",
    maxCapacity: String(group.max_capacity),
    isPrivate: group.is_private === 1,
  };

  async function handleSave(input: UpdateGroupRequest) {
    await updateGroup(group.group_id, input);
    onSaved();
    onClose();
  }

  return (
    <Dialog open={open} onClose={onClose} title="Edit group">
      <GroupForm
        initialValues={initialValues}
        submitLabel="Save changes"
        submittingLabel="Saving…"
        onSubmit={handleSave}
        onCancel={onClose}
      />
    </Dialog>
  );
}
