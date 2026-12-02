import { del, get, post, put } from "../backendRaw";
import type { StudySessionRequest } from "../../../shared/sessionSchemas";
import type {
  StudySession,
  StudySessionListResponse,
  StudySessionResponse,
} from "../../../shared/sessionTypes";

export type { StudySessionRequest };

export async function fetchSessions(groupId: number): Promise<StudySession[]> {
  const response = await get<StudySessionListResponse>(
    `/groups/${groupId}/sessions`,
  );
  return response.sessions;
}

export async function createSession(
  groupId: number,
  input: StudySessionRequest,
): Promise<StudySession> {
  const response = await post<StudySessionResponse>(
    `/groups/${groupId}/sessions`,
    input,
  );
  return response.session;
}

export async function updateSession(
  groupId: number,
  sessionId: number,
  input: StudySessionRequest,
): Promise<StudySession> {
  const response = await put<StudySessionResponse>(
    `/groups/${groupId}/sessions/${sessionId}`,
    input,
  );
  return response.session;
}

export async function deleteSession(
  groupId: number,
  sessionId: number,
): Promise<void> {
  await del<null>(`/groups/${groupId}/sessions/${sessionId}`);
}
