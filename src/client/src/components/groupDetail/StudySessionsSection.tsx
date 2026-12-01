import type { StudySession } from "../../../../shared/sessionTypes";
import { SectionCard } from "../SectionCard";
import { SessionItem } from "./SessionItem";

interface StudySessionsSectionProps {
  groupId: number;
  isAdmin: boolean;
}

export function StudySessionsSection({
  groupId,
  isAdmin,
}: StudySessionsSectionProps) {
  // TODO: load from GET /api/groups/:id/sessions once it exists.
  const sessions: StudySession[] = [];

  function handleEditSession(sessionId: number) {
    console.log("Edit study session", { groupId, sessionId });
  }

  function handleDeleteSession(sessionId: number) {
    console.log("Delete study session", { groupId, sessionId });
  }

  return (
    <SectionCard title="Study Sessions">
      {sessions.length === 0 ? (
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
    </SectionCard>
  );
}
