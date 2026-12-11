import { z } from "zod";
import { categories } from "@/services/admin";
import {
  reviewActionSchema,
  feedbackSchema,
  submissionDetailSchema,
  submissionPageSchema,
  submissionSummarySchema,
} from "@/services/workspace";

const id = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const submitter = z.object({ id, username: z.string() });
export const stageSchema = z.enum([
  "standard",
  "second_review",
  "escalated",
  "finalized",
]);
export const prioritySchema = z.enum(["normal", "high", "urgent"]);
export const reviewSummarySchema = submissionSummarySchema.extend({
  submitter,
  scores: z
    .record(z.enum(categories), z.number().int().min(0).max(7))
    .nullable(),
  detected_categories: z.array(z.enum(categories)),
  stage: stageSchema,
  priority: prioritySchema,
});
export const reviewPageSchema = submissionPageSchema.extend({
  items: z.array(reviewSummarySchema),
});
export const reviewDetailSchema = submissionDetailSchema.extend({
  submitter,
  workflow: z.object({
    stage: stageSchema,
    priority: prioritySchema,
    latest_review_action_id: id.nullable(),
    allowed_actions: z.array(reviewActionSchema),
    restriction_reason: z.string().nullable(),
  }),
});
export const reviewDecisionSchema = z
  .object({
    action: reviewActionSchema,
    comments: z
      .string()
      .trim()
      .refine(
        (value) => Array.from(value).length <= 5000,
        "Use no more than 5,000 characters.",
      )
      .nullable(),
    expected_review_action_id: id.nullable(),
    feedback: z.array(feedbackSchema).max(4).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.action !== "approve" && !value.comments)
      ctx.addIssue({
        code: "custom",
        path: ["comments"],
        message:
          "Add a comment for rejection, escalation or additional review.",
      });
  });
export type ReviewDetail = z.infer<typeof reviewDetailSchema>;
export type ReviewAction = z.infer<typeof reviewActionSchema>;
export const stageLabels: Record<z.infer<typeof stageSchema>, string> = {
  standard: "Awaiting review",
  second_review: "Additional review",
  escalated: "Escalated",
  finalized: "Finalized",
};
export const actionLabels: Record<ReviewAction, string> = {
  approve: "Approve submission",
  reject: "Reject submission",
  escalate: "Escalate to administrator",
  request_review: "Request additional review",
};
