import { z } from "zod";

export const analyticsRangeSchema = z
  .object({ from_date: z.iso.date(), to_date: z.iso.date() })
  .refine(
    (value) => {
      const days =
        (Date.parse(value.to_date + "T00:00:00Z") -
          Date.parse(value.from_date + "T00:00:00Z")) /
        86_400_000;
      return days >= 0 && days <= 365;
    },
    {
      path: ["to_date"],
      message: "Choose an ordered range of no more than 366 days.",
    },
  );

export function defaultAnalyticsRange(today = new Date()) {
  return {
    from_date: new Date(today.getTime() - 29 * 86_400_000)
      .toISOString()
      .slice(0, 10),
    to_date: today.toISOString().slice(0, 10),
  };
}
