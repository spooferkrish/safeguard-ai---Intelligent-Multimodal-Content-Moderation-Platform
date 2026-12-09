import type { Submission } from "@/lib/preview/schema";
import { moderationTrend, submissionTotals } from "@/lib/preview/selectors";

export function SubmissionMetrics({
  submissions,
  period,
}: {
  submissions: Submission[];
  period?: { start: string; end: string };
}) {
  const totals = submissionTotals(submissions);
  const trend = period
    ? moderationTrend(submissions, period.start, period.end)
    : [];
  const types = submissions.filter((s) => s.type === "text").length;
  const metrics = [
    ["Total submissions", totals.total, "total"],
    ["Approved content", totals.approved, "approved"],
    ["Blocked content", totals.blocked, "blocked"],
    ["Pending human reviews", totals.review, "review"],
  ] as const;
  return (
    <div className="metric-grid">
      {metrics.map(([label, value, key]) => (
        <div
          className="metric glass"
          key={label}
          role="group"
          aria-label={label}
        >
          <p className="metric-label">{label}</p>
          <p className="metric-value">{value.toLocaleString()}</p>
          {period && (
            <div className="metric-foot">
              <small>
                {key === "total"
                  ? `${types} text · ${totals.total - types} images`
                  : `${value} of ${totals.total}`}
              </small>
              <svg
                viewBox="0 0 72 28"
                width="72"
                height="28"
                aria-hidden="true"
              >
                <polyline
                  fill="none"
                  stroke="var(--primary)"
                  strokeWidth="2"
                  points={trend
                    .map(
                      (row, index) =>
                        `${(index * 70) / Math.max(1, trend.length - 1) + 1},${26 - (row[key] * 24) / Math.max(1, ...trend.map((day) => day[key]))}`,
                    )
                    .join(" ")}
                />
              </svg>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
