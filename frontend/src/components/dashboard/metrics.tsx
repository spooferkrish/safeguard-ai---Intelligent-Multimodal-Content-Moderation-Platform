import type { Submission } from "@/lib/preview/schema";
import { submissionTotals } from "@/lib/preview/selectors";

export function SubmissionMetrics({
  submissions,
}: {
  submissions: Submission[];
}) {
  const totals = submissionTotals(submissions);
  const metrics = [
    ["Total submissions", totals.total],
    ["Approved content", totals.approved],
    ["Blocked content", totals.blocked],
    ["Pending human reviews", totals.review],
  ] as const;
  return (
    <div className="metric-grid">
      {metrics.map(([label, value]) => (
        <div
          className="metric glass"
          key={label}
          role="group"
          aria-label={label}
        >
          <p className="metric-label">{label}</p>
          <p className="metric-value">{value.toLocaleString()}</p>
        </div>
      ))}
    </div>
  );
}
