import { z } from "zod";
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
export const policyListSchema = z.array(
  z.object({
    version: z.string(),
    active: z.boolean(),
    thresholds: z.record(z.string(), threshold),
  }),
);
export const policySchema = z.object({
  version: z
    .string()
    .trim()
    .min(1, "Choose a version name.")
    .max(80)
    .regex(
      /^[a-zA-Z0-9_.-]+$/,
      "Use letters, numbers, dots, dashes or underscores.",
    ),
  thresholds: z.record(
    z.enum(categories),
    threshold.refine((value) => value.review <= value.block, {
      path: ["block"],
      message: "Block must be at least the review threshold.",
    }),
  ),
});
export const policyReplySchema = z.object({ version: z.string() });
export const overviewSchema = z.object({
  total: z.number().int().nonnegative(),
  by_status: z.record(z.string(), z.number().int().nonnegative()),
  by_content_type: z.record(z.string(), z.number().int().nonnegative()),
  category_flags: z.record(z.string(), z.number().int().nonnegative()),
  unassessed_count: z.number().int().nonnegative(),
  daily_submissions: z.array(
    z.object({ date: z.iso.date(), total: z.number().int().nonnegative() }),
  ),
});
export const auditPageSchema = z.object({
  items: z.array(
    z.object({
      id: z.number().int().positive(),
      user_id: z.number().int().positive().nullable(),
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
