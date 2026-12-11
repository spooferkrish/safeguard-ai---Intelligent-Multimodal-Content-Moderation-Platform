import { z } from "zod";

const id = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const feedbackLabels = {
  false_positive: "Possible false positive",
  false_negative: "Possible false negative",
  language_issue: "Language issue",
  missing_context: "Missing context",
} as const;
export const feedbackSchema = z.enum([
  "false_positive",
  "false_negative",
  "language_issue",
  "missing_context",
]);
export const reviewActionSchema = z.enum([
  "approve",
  "reject",
  "escalate",
  "request_review",
]);
export const reviewOutcomeLabels = {
  approve: "Approved",
  reject: "Rejected",
  escalate: "Escalated",
  request_review: "Requested additional review",
} as const;
export const statusSchema = z.enum([
  "pending",
  "processing",
  "approved",
  "review",
  "blocked",
  "failed",
]);
export const submissionSummarySchema = z.object({
  id,
  user_id: id,
  content_type: z.enum(["text", "image"]),
  status: statusSchema,
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
});
export const submissionPageSchema = z.object({
  items: z.array(submissionSummarySchema),
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
});
const severity = z.number().int().min(0).max(7);
export const submissionDetailSchema = submissionSummarySchema.extend({
  language: z.string().nullable().optional(),
  context: z.string().nullable().optional(),
  duplicate_detected: z.boolean().optional(),
  original_text: z.string().nullable(),
  image_available: z.boolean(),
  results: z.array(
    z.object({
      id,
      submission_id: id,
      provider: z.string(),
      hate_severity: severity,
      violence_severity: severity,
      self_harm_severity: severity,
      sexual_severity: severity,
      created_at: z.iso.datetime(),
    }),
  ),
  decisions: z.array(
    z.object({
      id,
      decision: z.enum(["approved", "review", "blocked"]),
      reason: z.string(),
      policy_version: z.string(),
      policy_snapshot: z
        .object({
          version: z.string(),
          thresholds: z.record(
            z.string(),
            z.object({ review: severity, block: severity }),
          ),
          blocklist: z
            .array(
              z.object({
                phrase: z.string(),
                action: z.enum(["review", "blocked"]),
              }),
            )
            .optional(),
        })
        .nullable()
        .optional(),
      created_at: z.iso.datetime(),
    }),
  ),
  rewrites: z.array(
    z.object({
      id,
      rewritten_text: z.string().nullable(),
      rewrite_status: z.string(),
    }),
  ),
  review_actions: z.array(
    z.object({
      id,
      moderator_id: id,
      action: reviewActionSchema,
      comments: z.string().nullable(),
      feedback: z.array(feedbackSchema).nullable().optional(),
      created_at: z.iso.datetime(),
    }),
  ),
});
export type SubmissionDetail = z.infer<typeof submissionDetailSchema>;
export type SubmissionSummary = z.infer<typeof submissionSummarySchema>;
export const statusLabels: Record<z.infer<typeof statusSchema>, string> = {
  pending: "Pending",
  processing: "Processing",
  approved: "Approved",
  review: "Human review",
  blocked: "Blocked",
  failed: "Failed",
};
