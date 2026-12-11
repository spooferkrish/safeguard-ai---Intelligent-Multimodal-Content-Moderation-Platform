import { z } from "zod";
import { reviewActionSchema, statusSchema } from "@/services/workspace";
import { userSchema } from "@/lib/auth";

export const userPageSchema = z.object({
  items: z.array(userSchema),
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
});
export const categories = ["hate", "violence", "self-harm", "sexual"] as const;
const threshold = z.object({
  review: z.number().int().min(0).max(7),
  block: z.number().int().min(0).max(7),
});
export const blockRuleSchema = z.object({
  phrase: z
    .string()
    .trim()
    .min(1, "Enter a phrase.")
    .max(120)
    .refine((value) => !value.includes("\0"), "Remove null characters."),
  action: z.enum(["review", "blocked"]),
});
export const policyListSchema = z.array(
  z.object({
    version: z.string(),
    active: z.boolean(),
    thresholds: z.record(z.string(), threshold),
    blocklist: z.array(blockRuleSchema).max(50).default([]),
  }),
);
export const policySchema = z.object({
  version: z
    .string()
    .trim()
    .min(1, "Choose a version name.")
    .max(80)
    .regex(
      /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/,
      "Use letters, numbers, dots, dashes or underscores.",
    ),
  thresholds: z.record(
    z.enum(categories),
    threshold.refine((value) => value.review <= value.block, {
      path: ["block"],
      message: "Block must be at least the review threshold.",
    }),
  ),
  blocklist: z.array(blockRuleSchema).max(50),
});
export const policyReplySchema = z.object({ version: z.string() });
export const overviewSchema = z.object({
  total: z.number().int().nonnegative(),
  by_status: z.record(statusSchema, z.number().int().nonnegative()),
  by_content_type: z.record(
    z.enum(["text", "image"]),
    z.number().int().nonnegative(),
  ),
  category_flags: z.record(z.enum(categories), z.number().int().nonnegative()),
  unassessed_count: z.number().int().nonnegative(),
  high_risk_count: z.number().int().nonnegative(),
  daily_submissions: z.array(
    z.object({ date: z.iso.date(), total: z.number().int().nonnegative() }),
  ),
});
export const auditPageSchema = z.object({
  items: z.array(
    z.object({
      id: z.number().int().positive(),
      user_id: z.number().int().positive().nullable(),
      actor_username: z.string().nullable(),
      action: z.string(),
      entity_type: z.string(),
      entity_id: z.string(),
      created_at: z.iso.datetime(),
    }),
  ),
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
});

const count = z.number().int().nonnegative();
export const trendsSchema = z.object({
  from_date: z.iso.date(),
  to_date: z.iso.date(),
  items: z.array(
    z.object({
      date: z.iso.date(),
      total: count,
      by_status: z.record(statusSchema, count),
    }),
  ),
});
export const categoryAnalyticsSchema = z.object({
  total_submissions: count,
  assessed_count: count,
  unassessed_count: count,
  items: z.array(
    z.object({
      category: z.enum(categories),
      flagged_count: count,
      severity_counts: z.record(z.string(), count),
    }),
  ),
});
export const moderatorAnalyticsSchema = z.object({
  moderators: z.object({
    total: count,
    limit: z.number().int().positive(),
    offset: count,
    items: z.array(
      z.object({
        moderator_id: z.number().int().positive(),
        username: z.string(),
        is_active: z.boolean(),
        total_actions: count,
        submissions_reviewed: count,
        action_counts: z.record(reviewActionSchema, count),
      }),
    ),
  }),
  recent_actions: z.array(
    z.object({
      id: z.number().int().positive(),
      moderator_id: z.number().int().positive(),
      moderator_username: z.string(),
      submission_id: z.number().int().positive(),
      action: reviewActionSchema,
      created_at: z.iso.datetime(),
    }),
  ),
});
