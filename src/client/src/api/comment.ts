import { del, get, post } from "../backendRaw";
import type { CreateCommentRequest } from "../../../shared/commentSchemas";
import type {
  CommentListResponse,
  CommentWithAuthor,
  CreateCommentResponse,
} from "../../../shared/commentTypes";

export async function fetchComments(
  groupId: number,
): Promise<CommentWithAuthor[]> {
  const response = await get<CommentListResponse>(
    `/groups/${groupId}/comments`,
  );
  return response.comments;
}

export async function addComment(
  groupId: number,
  content: string,
): Promise<number> {
  const body: CreateCommentRequest = { content };
  const response = await post<CreateCommentResponse>(
    `/groups/${groupId}/comments`,
    body,
  );
  return response.commentId;
}

export async function deleteComment(
  groupId: number,
  commentId: number,
): Promise<void> {
  await del<null>(`/groups/${groupId}/comments/${commentId}`);
}
