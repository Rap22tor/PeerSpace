import { useState, type FormEvent } from "react";
import type { StudySession } from "../../../../shared/sessionTypes";
import {
  createSession,
  updateSession,
  type StudySessionRequest,
} from "../../api/session";
import { getFormErrorMessage } from "../../auth/errors";
import { ApiError } from "../../backendRaw";
import { Button } from "../Button";
import { Dialog } from "../Dialog";
import { FormBanner } from "../FormBanner";
import { TextField } from "../TextField";

interface SessionFormErrors {
  title?: string;
  scheduledAt?: string;
  meetingLink?: string;
}

interface SessionDialogProps {
  open: boolean;
  groupId: number;
  session: StudySession | null;
  onClose: () => void; // callback for close
  onSaved: () => void; // callback after saving a session
}

export function SessionDialog({
  open,
  groupId,
  session,
  onClose,
  onSaved,
}: SessionDialogProps) {
  const title = session === null ? "Add a study session" : "Edit study session";

  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <SessionForm
        groupId={groupId}
        session={session}
        onClose={onClose}
        onSaved={onSaved}
      />
    </Dialog>
  );
}

interface SessionFormProps {
  groupId: number;
  session: StudySession | null;
  onClose: () => void;
  onSaved: () => void;
}

function SessionForm({ groupId, session, onClose, onSaved }: SessionFormProps) {
  const [title, setTitle] = useState(session === null ? "" : session.title);
  // datetime-local needs "YYYY-MM-DDTHH:mm", so any seconds are dropped here.
  const [scheduledAt, setScheduledAt] = useState(
    session === null ? "" : session.scheduled_at.slice(0, 16),
  );
  const [meetingLink, setMeetingLink] = useState(session?.meeting_link ?? "");
  const [errors, setErrors] = useState<SessionFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    // Quick checks before sending. The server checks everything again.
    const nextErrors: SessionFormErrors = {};
    if (title.trim() === "") {
      nextErrors.title = "Enter a session title";
    }
    if (scheduledAt === "" || Number.isNaN(new Date(scheduledAt).getTime())) {
      nextErrors.scheduledAt = "Pick a date and time";
    }
    setErrors(nextErrors);
    setFormError(null);
    if (
      nextErrors.title !== undefined ||
      nextErrors.scheduledAt !== undefined
    ) {
      return;
    }

    const trimmedLink = meetingLink.trim();
    const input: StudySessionRequest = {
      title: title.trim(),
      scheduledAt,
      meetingLink: trimmedLink === "" ? undefined : trimmedLink,
    };

    setSubmitting(true);
    try {
      if (session === null) {
        await createSession(groupId, input);
      } else {
        await updateSession(groupId, session.session_id, input);
      }
      onSaved();
      onClose();
    } catch (error) {
      handleSubmitError(error);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmitError(error: unknown) {
    if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
      setErrors({
        title: error.fields.title,
        scheduledAt: error.fields.scheduledAt,
        meetingLink: error.fields.meetingLink,
      });
      return;
    }
    setFormError(getFormErrorMessage(error));
  }

  let submitLabel = session === null ? "Add session" : "Save changes";
  if (submitting) {
    submitLabel = "Saving…";
  }

  return (
    <form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
    >
      {formError !== null ? <FormBanner>{formError}</FormBanner> : null}
      <TextField
        label="Title"
        autoFocus
        value={title}
        onChange={(value) => {
          setTitle(value);
          setErrors({ ...errors, title: undefined });
        }}
        error={errors.title}
      />
      <TextField
        label="Date and time"
        type="datetime-local"
        value={scheduledAt}
        onChange={(value) => {
          setScheduledAt(value);
          setErrors({ ...errors, scheduledAt: undefined });
        }}
        error={errors.scheduledAt}
      />
      <TextField
        label="Meeting link (optional)"
        type="url"
        placeholder="https://…"
        value={meetingLink}
        onChange={(value) => {
          setMeetingLink(value);
          setErrors({ ...errors, meetingLink: undefined });
        }}
        error={errors.meetingLink}
      />
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          fullWidth={false}
          disabled={submitting}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button fullWidth={false} disabled={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
