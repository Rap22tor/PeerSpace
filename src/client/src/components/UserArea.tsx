import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { getFormErrorMessage } from "../auth/errors";

export function UserArea() {
  const { user, logout } = useAuth();
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setError(null);
    try {
      await logout();
    } catch (caught) {
      setError(getFormErrorMessage(caught));
    }
  }

  return (
    <div className="flex min-w-0 items-center gap-3">
      {error !== null ? (
        <span role="alert" className="text-small text-danger">
          {error}
        </span>
      ) : null}
      <span className="min-w-0 truncate font-medium">{user?.username}</span>

      <button
        type="button"
        className="h-9 shrink-0 cursor-pointer rounded-md border border-line px-3 text-sm hover:border-field"
        onClick={() => {
          void handleSignOut();
        }}
      >
        Sign out
      </button>
    </div>
  );
}
