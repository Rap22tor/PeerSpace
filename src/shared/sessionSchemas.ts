import { z } from "zod";

// Validates the title, timezone-aware schedule, and optional meeting URL.
const studySessionFieldsSchema = z.object({
  title: z.string().trim().min(1, "Enter a session title"),
  scheduledAt: z.iso.datetime({
    offset: true,
    error: "Enter a valid date and time with a timezone",
  }),
  meetingLink: z
    .url({
      protocol: /^https?$/,
      error: "Enter a valid HTTP or HTTPS URL",
    })
    .optional(),
});

// Validates the body used to create a study session.
export const createStudySessionSchema = studySessionFieldsSchema;

// Validates the full replacement body used to update a study session.
export const updateStudySessionSchema = studySessionFieldsSchema;
