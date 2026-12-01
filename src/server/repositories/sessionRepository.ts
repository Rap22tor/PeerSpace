import { Db } from "../db/database";
import { StudySession } from "../../shared/sessionTypes";
import { CreateStudySessionInput } from "../../shared/sessionTypes";
import { UpdateStudySessionInput } from "../../shared/sessionTypes";

// Gets all group study sessions ordered by their actual scheduled instant.
export function getGroupStudySessions(db: Db, groupId: number): StudySession[] {
  const statement = db.prepare(`
    SELECT session_id, group_id, title, scheduled_at, meeting_link, created_at
    FROM sessions
    WHERE group_id = ?
    ORDER BY julianday(scheduled_at) ASC, session_id ASC
  `);

  return statement.all(groupId) as StudySession[];
}

// Gets one study session only when it belongs to the supplied group.
export function getGroupStudySession(
  db: Db,
  groupId: number,
  sessionId: number,
): StudySession | undefined {
  const statement = db.prepare(`
    SELECT session_id, group_id, title, scheduled_at, meeting_link, created_at
    FROM sessions
    WHERE group_id = ? AND session_id = ?
  `);

  return statement.get(groupId, sessionId) as StudySession | undefined;
}

// Add new study session
export function addStudySession(db: Db, data: CreateStudySessionInput): number {
  const statement = db.prepare(`
    INSERT INTO sessions (group_id, title, scheduled_at, meeting_link)
    VALUES (?, ?, ?, ?)
  `);
  const result = statement.run(
    data.groupId,
    data.title,
    data.scheduledAt,
    data.meetingLink ?? null,
  );
  return Number(result.lastInsertRowid);
}

// Replaces a session only when both its group and session IDs match.
export function updateStudySession(
  db: Db,
  groupId: number,
  sessionId: number,
  data: UpdateStudySessionInput,
): number {
  const statement = db.prepare(`
    UPDATE sessions 
    SET title = ?, scheduled_at = ?, meeting_link = ?
    WHERE group_id = ? AND session_id = ?
  `);
  const result = statement.run(
    data.title,
    data.scheduledAt,
    data.meetingLink ?? null,
    groupId,
    sessionId,
  );
  return result.changes; // number of changed lines
}

// Deletes a session only when both its group and session IDs match.
export function deleteStudySession(
  db: Db,
  groupId: number,
  sessionId: number,
): number {
  const statement = db.prepare(`
    DELETE FROM sessions
    WHERE group_id = ? AND session_id = ?
  `);

  return statement.run(groupId, sessionId).changes;
}
