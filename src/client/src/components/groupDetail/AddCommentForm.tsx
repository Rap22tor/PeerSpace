import { useState, type FormEvent } from "react";
import { Button } from "../Button";

interface AddCommentFormProps {
  onSubmit: (content: string) => void;
}

export function AddCommentForm({ onSubmit }: AddCommentFormProps) {
  const [comment, setComment] = useState("");
  const trimmed = comment.trim();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (trimmed) {
      onSubmit(trimmed);
    }
  }

  return (
    <form className="mt-4 flex flex-col gap-4" onSubmit={handleSubmit}>
      <input
        className="w-full rounded-xl border border-line p-4 shadow-xs"
        aria-label="New comment"
        placeholder="Enter a comment…"
        value={comment}
        onChange={(event) => {
          setComment(event.target.value);
        }}
      />
      {trimmed && <Button>Send Comment</Button>}
    </form>
  );
}
