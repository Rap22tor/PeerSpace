import { useState } from "react";
import type { GroupWithMembership } from "../../../shared/groupTypes";
import { Button } from "./Button";
import { CreateGroupDialog } from "./CreateGroupDialog";

interface CreateGroupButtonProps {
  onCreated?: (group: GroupWithMembership) => void; // callback
}

export function CreateGroupButton({ onCreated }: CreateGroupButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        fullWidth={false}
        onClick={() => {
          setOpen(true);
        }}
      >
        Create group
      </Button>
      <CreateGroupDialog
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        onCreated={onCreated}
      />
    </>
  );
}
