import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { workspaceSchema } from "./schema";
import {
  categoryDistribution,
  filterSubmissions,
  moderationTrend,
  submissionTotals,
} from "./selectors";
import { updateWorkspace } from "./reducer";

const fixture = workspaceSchema.parse(
  JSON.parse(
    readFileSync(
      new URL("../../../public/preview/workspace.json", import.meta.url),
      "utf8",
    ),
  ),
);

describe("shared sample workspace", () => {
  it("validates the fixtures and reconciles independent dashboard totals", () => {
    expect(fixture.kind).toBe("sample");
    expect(submissionTotals(fixture.submissions)).toEqual({
      total: 12,
      approved: 6,
      review: 3,
      blocked: 3,
    });
    const trend = moderationTrend(
      fixture.submissions,
      fixture.period.start,
      fixture.period.end,
    );
    expect(trend).toHaveLength(7);
    expect(trend.reduce((sum, day) => sum + day.total, 0)).toBe(12);
  });
  it("applies combined search, type, category, outcome and date filters", () => {
    expect(
      filterSubmissions(fixture.submissions, {
        search: " heated ",
        type: "text",
        category: "violence",
        outcome: "review",
        start: "2026-12-01",
        end: "2026-12-02",
      }).map((item) => item.id),
    ).toEqual(["SG-1002"]);
    expect(
      filterSubmissions(fixture.submissions, { search: "no matching sample" }),
    ).toEqual([]);
  });
  it("counts category flags without assuming they form an exclusive pie", () => {
    const multiple = {
      ...fixture.submissions[0],
      severities: {
        hate: "medium",
        violence: "low",
        "self-harm": "none",
        sexual: "none",
      },
    } as const;
    expect(
      categoryDistribution([multiple])
        .filter((row) => row.count === 1)
        .map((row) => row.category),
    ).toEqual(["hate", "violence"]);
  });
  it("moves a review item once and updates the same history and metrics", () => {
    const changed = updateWorkspace(fixture, {
      type: "review",
      id: "SG-1002",
      outcome: "approved",
      note: "Context reviewed.",
      occurredAt: "2026-12-10T05:00:00Z",
    });
    expect(submissionTotals(changed.submissions)).toEqual({
      total: 12,
      approved: 7,
      review: 2,
      blocked: 3,
    });
    expect(
      changed.submissions.find((item) => item.id === "SG-1002")?.reviewNote,
    ).toBe("Context reviewed.");
    expect(changed.activities[0].submissionId).toBe("SG-1002");
    expect(
      updateWorkspace(changed, {
        type: "review",
        id: "SG-1002",
        outcome: "blocked",
        note: "",
        occurredAt: "2026-12-10T05:01:00Z",
      }),
    ).toBe(changed);
    expect(fixture.submissions[1].outcome).toBe("review");
  });
  it("accepts a sample rewrite without approving the original or changing scores", () => {
    const changed = updateWorkspace(fixture, {
      type: "accept-rewrite",
      id: "SG-1002",
    });
    expect(changed.submissions[1].rewrite?.accepted).toBe(true);
    expect(changed.submissions[1].outcome).toBe("review");
    expect(changed.submissions[1].severities).toEqual(
      fixture.submissions[1].severities,
    );
    expect(
      updateWorkspace(fixture, { type: "accept-rewrite", id: "SG-1003" })
        .submissions[2].rewrite,
    ).toBeUndefined();
  });
  it("keeps an empty workspace honest and bounds excessive date ranges", () => {
    expect(submissionTotals([])).toEqual({
      total: 0,
      approved: 0,
      review: 0,
      blocked: 0,
    });
    expect(moderationTrend([], "2026-12-07", "2026-12-01")).toEqual([]);
    expect(moderationTrend([], "2020-01-01", "2030-01-01")).toHaveLength(366);
  });
});
