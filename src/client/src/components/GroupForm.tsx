import { useRef, useState, type FormEvent } from "react";
import type { CreateGroupRequest } from "../api/group";
import { getFormErrorMessage } from "../auth/errors";
import { ApiError } from "../backendRaw";
import {
  validateGroupCapacity,
  validateGroupDescription,
  validateGroupTags,
  validateGroupTitle,
} from "../validation/group";
import { Button } from "./Button";
import { CheckboxField } from "./CheckboxField";
import { FormBanner } from "./FormBanner";
import { TextAreaField } from "./TextAreaField";
import { TextField } from "./TextField";

export interface GroupFormValues {
  title: string;
  description: string;
  tags: string;
  maxCapacity: string;
  isPrivate: boolean;
}

interface GroupFormErrors {
  title?: string;
  description?: string;
  tags?: string;
  maxCapacity?: string;
}

interface GroupFormProps {
  initialValues: GroupFormValues;
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (input: CreateGroupRequest) => Promise<void>;
  onCancel: () => void;
}

export function GroupForm({
  initialValues,
  submitLabel,
  submittingLabel,
  onSubmit,
  onCancel,
}: GroupFormProps) {
  const [title, setTitle] = useState(initialValues.title);
  const [description, setDescription] = useState(initialValues.description);
  const [tags, setTags] = useState(initialValues.tags);
  const [capacity, setCapacity] = useState(initialValues.maxCapacity);
  const [isPrivate, setIsPrivate] = useState(initialValues.isPrivate);
  const [errors, setErrors] = useState<GroupFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const titleRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const tagsRef = useRef<HTMLInputElement>(null);
  const capacityRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    const nextErrors: GroupFormErrors = {
      title: validateGroupTitle(title),
      description: validateGroupDescription(description),
      tags: validateGroupTags(tags),
      maxCapacity: validateGroupCapacity(capacity),
    };
    setErrors(nextErrors);
    setFormError(null);

    if (nextErrors.title !== undefined) {
      titleRef.current?.focus();
      return;
    }
    if (nextErrors.description !== undefined) {
      descriptionRef.current?.focus();
      return;
    }
    if (nextErrors.tags !== undefined) {
      tagsRef.current?.focus();
      return;
    }
    if (nextErrors.maxCapacity !== undefined) {
      capacityRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        description,
        tags,
        isPrivate,
        maxCapacity: Number(capacity),
      });
    } catch (error) {
      handleSubmitError(error);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmitError(error: unknown) {
    if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
      const fieldErrors: GroupFormErrors = {
        title: error.fields.title,
        description: error.fields.description,
        tags: error.fields.tags,
        maxCapacity: error.fields.maxCapacity,
      };
      const hasVisibleError = Object.values(fieldErrors).some((message) => {
        return message !== undefined;
      });
      // Fields without an input (like isPrivate) would show nothing.
      if (hasVisibleError) {
        setErrors(fieldErrors);
        return;
      }
    }
    setFormError(getFormErrorMessage(error));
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
        ref={titleRef}
        label="Title"
        autoFocus
        value={title}
        onChange={(value) => {
          setTitle(value);
          setErrors({ ...errors, title: undefined });
        }}
        error={errors.title}
      />
      <TextAreaField
        ref={descriptionRef}
        label="Description (optional)"
        value={description}
        onChange={(value) => {
          setDescription(value);
          setErrors({ ...errors, description: undefined });
        }}
        error={errors.description}
      />
      <TextField
        ref={tagsRef}
        label="Tags (optional)"
        hint="Comma-separated, for example: algorithms, exam prep"
        value={tags}
        onChange={(value) => {
          setTags(value);
          setErrors({ ...errors, tags: undefined });
        }}
        error={errors.tags}
      />
      <TextField
        ref={capacityRef}
        label="Maximum members"
        type="number"
        value={capacity}
        onChange={(value) => {
          setCapacity(value);
          setErrors({ ...errors, maxCapacity: undefined });
        }}
        error={errors.maxCapacity}
      />
      <CheckboxField
        label="Private group"
        checked={isPrivate}
        onChange={setIsPrivate}
      />
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          fullWidth={false}
          disabled={submitting}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button fullWidth={false} disabled={submitting}>
          {submitting ? submittingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}
