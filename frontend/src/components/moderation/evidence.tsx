import {
  categories,
  categoryLabels,
  outcomeLabels,
  severityLevels,
  type Outcome,
  type Submission,
} from "@/lib/preview/schema";

export function OutcomeBadge({ outcome }: { outcome: Outcome }) {
  return (
    <span className={`status-badge status-${outcome}`}>
      {outcomeLabels[outcome]}
    </span>
  );
}
export function SeverityIndicators({
  severities,
}: {
  severities: Submission["severities"];
}) {
  return (
    <div className="severity-list">
      {categories.map((category) => {
        const level = severityLevels.indexOf(severities[category]);
        return (
          <div key={category}>
            <div className="severity-heading">
              <span>{categoryLabels[category]}</span>
              <span>
                {severities[category][0].toUpperCase() +
                  severities[category].slice(1)}
              </span>
            </div>
            <div
              className="severity-track"
              role="meter"
              aria-label={categoryLabels[category] + " severity"}
              aria-valuemin={0}
              aria-valuemax={3}
              aria-valuenow={level}
              aria-valuetext={severities[category]}
            >
              {[1, 2, 3].map((step) => (
                <span key={step} className={step <= level ? "is-filled" : ""} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
