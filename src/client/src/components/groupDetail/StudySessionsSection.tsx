import { useEffect, useState } from "react";
import type { StudySession } from "../../../../shared/sessionTypes";
import { deleteSession, fetchSessions } from "../../api/session";
import { getFormErrorMessage } from "../../auth/errors";
import { useToast } from "../../toast/ToastContext";
import { Button } from "../Button";
import { ConfirmDialog } from "../ConfirmDialog";
import { SectionCard } from "../SectionCard";
import { SessionDialog } from "./SessionDialog";
import { SessionItem } from "./SessionItem";

interface StudySessionsSectionProps {
  groupId: number;
  isMember: boolean;
  isAdmin: boolean;
}

export function StudySessionsSection({
  groupId,
  isMember,
  isAdmin,
}: StudySessionsSectionProps) {
  const { showToast } = useToast();
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(
    null,
  );
  const [sessionToDelete, setSessionToDelete] = useState<StudySession | null>(
    null,
  );

  useEffect(() => {
    if (!isMember) {
      return;
    }

    let cancelled = false;

    fetchSessions(groupId)
      .then((loadedSessions) => {
        if (!cancelled) {
          setErrorMessage(null);
          setSessions(loadedSessions);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMessage(getFormErrorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [groupId, isMember, reloadCount]);

  function reloadSessions() {
    setReloadCount((count) => {
      return count + 1;
    });
  }

  function handleAddSession() {
    setEditingSession(null);
    setDialogOpen(true);
  }

  function handleEditSession(sessionId: number) {
    const session = sessions.find((item) => {
      return item.session_id === sessionId;
    });
    if (session === undefined) {
      return;
    }
    setEditingSession(session);
    setDialogOpen(true);
  }

  function handleDeleteSession(sessionId: number) {
    const session = sessions.find((item) => {
      return item.session_id === sessionId;
    });
    if (session === undefined) {
      return;
    }
    setSessionToDelete(session);
  }

  async function confirmDeleteSession(session: StudySession) {
    setSessionToDelete(null);
    try {
      await deleteSession(groupId, session.session_id);
      showToast(`Session “${session.title}” deleted.`);
      reloadSessions();
    } catch (err) {
      showToast(getFormErrorMessage(err));
    }
  }

  let deleteMessage = "";
  if (sessionToDelete !== null) {
    deleteMessage = `Delete “${sessionToDelete.title}”? This can't be undone.`;
  }

  return (
    <SectionCard title="Study Sessions">
      {!isMember ? (
        <p className="text-sm text-muted">
          Join the group to see its study sessions.
        </p>
      ) : errorMessage !== null ? (
        <p className="text-sm text-danger">{errorMessage}</p>
      ) : isLoading ? (
        <p className="text-sm text-muted">Loading study sessions…</p>
      ) : sessions.length === 0 ? (
        <p className="text-sm text-muted">No study sessions scheduled.</p>
      ) : (
        <ul className="divide-y divide-line">
          {sessions.map((session) => {
            return (
              <SessionItem
                key={session.session_id}
                session={session}
                canManage={isAdmin}
                onEdit={handleEditSession}
                onDelete={handleDeleteSession}
              />
            );
          })}
        </ul>
      )}

      {isAdmin && (
        <div className="mt-4">
          <Button
            type="button"
            variant="secondary"
            fullWidth={false}
            onClick={handleAddSession}
          >
            Add session
          </Button>
        </div>
      )}

      <SessionDialog
        open={dialogOpen}
        groupId={groupId}
        session={editingSession}
        onClose={() => {
          setDialogOpen(false);
        }}
        onSaved={() => {
          showToast(
            editingSession === null ? "Session added." : "Session updated.",
          );
          reloadSessions();
        }}
      />

      <ConfirmDialog
        open={sessionToDelete !== null}
        title="Delete study session"
        message={deleteMessage}
        confirmLabel="Delete"
        onConfirm={() => {
          if (sessionToDelete !== null) {
            void confirmDeleteSession(sessionToDelete);
          }
        }}
        onClose={() => {
          setSessionToDelete(null);
        }}
      />
    </SectionCard>
  );
}
