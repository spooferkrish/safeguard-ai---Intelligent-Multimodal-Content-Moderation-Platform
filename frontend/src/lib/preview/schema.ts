import { z } from "zod";

export const categories = ["hate", "violence", "self-harm", "sexual"] as const;
export const severityLevels = ["none", "low", "medium", "high"] as const;
export const outcomes = ["approved", "review", "blocked"] as const;
export const categoryLabels = {
  hate: "Hate",
  violence: "Violence",
  "self-harm": "Self-harm",
  sexual: "Sexual",
};
export const outcomeLabels = {
  approved: "Approved",
  review: "Needs review",
  blocked: "Blocked",
};
export const severitySchema = z.enum(severityLevels);
export const severityMapSchema = z.record(z.enum(categories), severitySchema);
export const outcomeSchema = z.enum(outcomes);

export const submissionSchema = z.object({
  id: z.string().regex(/^SG-\d{4}$/),
  type: z.enum(["text", "image"]),
  title: z.string().min(1),
  content: z.string().min(1),
  outcome: outcomeSchema,
  severities: severityMapSchema,
  explanation: z.string().min(1),
  submittedAt: z.iso.datetime(),
  image: z.literal("/preview/sample-workspace.jpg").optional(),
  rewrite: z
    .object({
      text: z.string().min(1),
      severities: severityMapSchema,
      accepted: z.boolean(),
    })
    .optional(),
  reviewNote: z.string().optional(),
});

export const userSchema = z.object({
  id: z.string().min(1),
  name: z
    .string()
    .trim()
    .min(2, "Enter a name with at least two characters.")
    .max(80),
  email: z.email("Enter a valid email address.").max(254),
  role: z.enum(["admin", "moderator", "user"]),
  active: z.boolean(),
});
export const policySchema = z.object({
  thresholds: severityMapSchema,
  requireHumanReview: z.boolean(),
});
export const profileSchema = z.object({
  userId: z.string().min(1),
  name: userSchema.shape.name,
  email: userSchema.shape.email,
  notifications: z.boolean(),
});
export const activitySchema = z.object({
  id: z.string(),
  submissionId: z.string().optional(),
  title: z.string(),
  description: z.string(),
  occurredAt: z.iso.datetime(),
});

export const workspaceSchema = z
  .object({
    kind: z.literal("sample"),
    period: z.object({ start: z.iso.date(), end: z.iso.date() }),
    submissions: z.array(submissionSchema),
    users: z.array(userSchema),
    policy: policySchema,
    profile: profileSchema,
    activities: z.array(activitySchema),
  })
  .superRefine((data, context) => {
    for (const [key, rows] of [
      ["submissions", data.submissions],
      ["users", data.users],
    ] as const) {
      if (new Set(rows.map((row) => row.id)).size !== rows.length) {
        context.addIssue({
          code: "custom",
          message: "Sample identifiers must be unique.",
          path: [key],
        });
      }
    }
    if (data.period.start > data.period.end) {
      context.addIssue({
        code: "custom",
        message: "Sample dates must be ordered.",
        path: ["period"],
      });
    }
  });

export type Category = (typeof categories)[number];
export type Severity = z.infer<typeof severitySchema>;
export type Outcome = z.infer<typeof outcomeSchema>;
export type Submission = z.infer<typeof submissionSchema>;
export type PreviewUser = z.infer<typeof userSchema>;
export type Policy = z.infer<typeof policySchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
