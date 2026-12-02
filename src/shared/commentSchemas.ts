import { z } from "zod";

// Validates the text submitted when creating a comment.
export const createCommentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty")
    .max(2000, "Comment must be 2000 characters or fewer"),
});

// What the client sends. A type alias so it can be passed as a request body.
export type CreateCommentRequest = z.input<typeof createCommentSchema>;
