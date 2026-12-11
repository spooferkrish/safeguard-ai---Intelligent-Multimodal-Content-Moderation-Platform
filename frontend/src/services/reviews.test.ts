import { describe, expect, it } from "vitest";
import { reviewDecisionSchema, reviewDetailSchema } from "@/services/reviews";

describe("human decision contracts", () => {
  it.each(["reject", "escalate", "request_review"])(
    "requires comments for %s",
    (action) => {
      expect(
        reviewDecisionSchema.safeParse({
          action,
          comments: "  ",
          expected_review_action_id: null,
        }).success,
      ).toBe(false);
      expect(
        reviewDecisionSchema.parse({
          action,
          comments: " Context checked ",
          expected_review_action_id: 7,
        }).comments,
      ).toBe("Context checked");
    },
  );
  it("permits approval without comments and rejects invalid action versions", () => {
    expect(
      reviewDecisionSchema.safeParse({
        action: "approve",
        comments: null,
        expected_review_action_id: null,
      }).success,
    ).toBe(true);
    expect(
      reviewDecisionSchema.safeParse({
        action: "approve",
        comments: null,
        expected_review_action_id: -1,
      }).success,
    ).toBe(false);
    expect(
      reviewDecisionSchema.safeParse({
        action: "override",
        comments: "Context",
        expected_review_action_id: null,
      }).success,
    ).toBe(false);
  });
  it("rejects overlong Unicode comments and incomplete workflow evidence", () => {
    expect(
      reviewDecisionSchema.safeParse({
        action: "approve",
        comments: "🙂".repeat(5001),
        expected_review_action_id: null,
      }).success,
    ).toBe(false);
    expect(reviewDetailSchema.safeParse({ id: 1 }).success).toBe(false);
  });
});
