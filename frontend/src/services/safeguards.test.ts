import { describe, expect, it } from "vitest";
import { blockRuleSchema, policySchema } from "@/services/admin";
import { reviewDecisionSchema } from "@/services/reviews";

describe("safety contracts", () => {
  it("bounds phrase rules and rejects unsafe version paths", () => {
    expect(
      blockRuleSchema.safeParse({ phrase: "  ", action: "blocked" }).success,
    ).toBe(false);
    expect(
      blockRuleSchema.safeParse({ phrase: "a".repeat(121), action: "review" })
        .success,
    ).toBe(false);
    expect(
      blockRuleSchema.safeParse({ phrase: "x", action: "approved" }).success,
    ).toBe(false);
    expect(
      policySchema.safeParse({
        version: "../unsafe",
        thresholds: {},
        blocklist: [],
      }).success,
    ).toBe(false);
  });
  it("accepts only supported structured feedback", () => {
    const base = {
      action: "approve",
      comments: null,
      expected_review_action_id: null,
    };
    expect(
      reviewDecisionSchema.safeParse({ ...base, feedback: ["language_issue"] })
        .success,
    ).toBe(true);
    expect(
      reviewDecisionSchema.safeParse({ ...base, feedback: ["grant_admin"] })
        .success,
    ).toBe(false);
  });
});
