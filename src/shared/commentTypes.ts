export interface CommentWithAuthor {
  comment_id: number;
  content: string;
  created_at: string;
  user_id: number;
  username: string;
}

export interface CreateCommentInput {
  groupId: number;
  userId: number;
  content: string;
}

// response body of GET /api/groups/:id/comments
export interface CommentListResponse {
  comments: CommentWithAuthor[];
}

// response body of POST /api/groups/:id/comments
export interface CreateCommentResponse {
  commentId: number;
}
