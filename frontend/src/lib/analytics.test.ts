import { expect, it } from "vitest";
import { analyticsRangeSchema, defaultAnalyticsRange } from "@/lib/analytics";

it("uses 30 inclusive UTC dates across year boundaries", () => {
  expect(defaultAnalyticsRange(new Date("2026-01-10T03:00:00Z"))).toEqual({
    from_date: "2025-12-12",
    to_date: "2026-01-10",
  });
});
it("accepts leap-year 366-day ranges and rejects reversed or unbounded ranges", () => {
  expect(
    analyticsRangeSchema.safeParse({
      from_date: "2024-01-01",
      to_date: "2024-12-31",
    }).success,
  ).toBe(true);
  for (const range of [
    { from_date: "2024-01-01", to_date: "2025-01-01" },
    { from_date: "2026-02-01", to_date: "2026-01-01" },
    { from_date: "", to_date: "2026-01-01" },
  ])
    expect(analyticsRangeSchema.safeParse(range).success).toBe(false);
});
