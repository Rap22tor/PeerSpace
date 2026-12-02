import { useState, type FormEvent } from "react";
import { addComment } from "../../api/comment";
import { getFormErrorMessage } from "../../auth/errors";
import { Button } from "../Button";
import { FormBanner } from "../FormBanner";

interface AddCommentFormProps {
  groupId: number;
  onAdded: () => void; // callback after comment action
}

export function AddCommentForm({ groupId, onAdded }: AddCommentFormProps) {
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = comment.trim();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trimmed || submitting) {
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await addComment(groupId, trimmed);
      setComment("");
      onAdded();
    } catch (err) {
      setError(getFormErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      className="mt-4 flex flex-col gap-4"
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
    >
      {error !== null ? <FormBanner>{error}</FormBanner> : null}
      <input
        className="w-full rounded-xl border border-line p-4 shadow-xs"
        aria-label="New comment"
        placeholder="Enter a comment…"
        value={comment}
        onChange={(event) => {
          setComment(event.target.value);
        }}
      />
      {trimmed && (
        <Button disabled={submitting}>
          {submitting ? "Sending…" : "Send Comment"}
        </Button>
      )}
    </form>
  );
}
