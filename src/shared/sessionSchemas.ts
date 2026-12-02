import { z } from "zod";

const studySessionFieldsSchema = z.object({
  title: z.string().trim().min(1, "Enter a session title"),
  scheduledAt: z.iso
    .datetime({ local: true, error: "Enter a valid date and time" })
    .refine((value) => {
      return !value.endsWith("Z");
    }, "Enter a date and time without a time zone"),
  meetingLink: z
    .url({
      protocol: /^https?$/,
      error: "Enter a valid HTTP or HTTPS URL",
    })
    .optional(),
});

export const createStudySessionSchema = studySessionFieldsSchema;

export const updateStudySessionSchema = studySessionFieldsSchema;

export type StudySessionRequest = z.input<typeof studySessionFieldsSchema>;
