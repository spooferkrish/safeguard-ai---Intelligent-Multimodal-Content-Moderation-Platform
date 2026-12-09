import Link from "next/link";

import { EmptyState } from "@/components/ui/feedback";
import type { Workspace } from "@/lib/preview/schema";
import { displayDate } from "@/lib/preview/selectors";

export function ActivityFeed({
  activities,
}: {
  activities: Workspace["activities"];
}) {
  if (!activities.length)
    return (
      <EmptyState
        title="No sample activity yet"
        description="Temporary review decisions will appear here."
      />
    );
  return (
    <div className="activity-list">
      {activities.slice(0, 5).map((activity) => (
        <div className="activity-row" key={activity.id}>
          <span className="activity-dot" aria-hidden="true" />
          <div>
            {activity.submissionId ? (
              <Link
                className="text-link"
                href={`/submissions/${activity.submissionId}`}
              >
                {activity.title}
              </Link>
            ) : (
              <span>{activity.title}</span>
            )}
            <p>{activity.description}</p>
          </div>
          <time dateTime={activity.occurredAt}>
            {displayDate(activity.occurredAt)}
          </time>
        </div>
      ))}
    </div>
  );
}
