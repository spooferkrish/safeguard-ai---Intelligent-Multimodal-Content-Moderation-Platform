"use client";

import {
  PencilLine,
  ChevronRight,
  FileText,
  ImageIcon,
  Inbox,
} from "lucide-react";
import Link from "next/link";

import { CategoryChart, TrendChart } from "@/components/analytics/charts";
import { ActivityFeed } from "@/components/dashboard/activity";
import { SubmissionMetrics } from "@/components/dashboard/metrics";
import { useWorkspace } from "@/components/preview/provider";
import { PageHeading } from "@/components/workspace/page-heading";
import {
  categoryDistribution,
  moderationTrend,
  displayDate,
  submissionTotals,
} from "@/lib/preview/selectors";

export function Dashboard() {
  const { workspace } = useWorkspace();
  const totals = submissionTotals(workspace.submissions);
  return (
    <>
      <PageHeading title="Dashboard">
        <Link href="/moderation/text" className="button button-primary">
          <PencilLine size={16} aria-hidden="true" /> Prepare text
        </Link>
      </PageHeading>
      <div className="stack dashboard-stack">
        <div className="review-overview">
          <section className="overview-lead glass">
            <div>
              <h2>Pending human reviews</h2>
              <p>
                Sample submissions flagged for a person between{" "}
                {displayDate(workspace.period.start)} and{" "}
                {displayDate(workspace.period.end)}.
              </p>
              <div className="row wrap">
                <Link className="button button-secondary" href="/review-queue">
                  <Inbox size={16} /> Open review queue
                </Link>
                <Link className="button image-action" href="/moderation/image">
                  <ImageIcon size={16} /> Prepare an image
                </Link>
              </div>
            </div>
            <div className="review-ring">
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle
                  cx="60"
                  cy="60"
                  r="53"
                  fill="none"
                  stroke="currentColor"
                  opacity=".22"
                  strokeWidth="7"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="53"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="7"
                  pathLength="100"
                  strokeDasharray={`${totals.total ? (100 * totals.review) / totals.total : 0} 100`}
                  transform="rotate(-90 60 60)"
                />
              </svg>
              <strong>{totals.review}</strong>
              <small>of {totals.total} submissions</small>
            </div>
          </section>
          <aside className="glass panel awaiting">
            <h2 className="section-title">Awaiting a decision</h2>
            <p className="small muted">Opens the sample result</p>
            {workspace.submissions
              .filter((item) => item.outcome === "review")
              .slice(0, 3)
              .map((item) => (
                <Link
                  className="pending-row"
                  href={`/submissions/${item.id}`}
                  key={item.id}
                >
                  {item.type === "image" ? (
                    <ImageIcon size={16} />
                  ) : (
                    <FileText size={16} />
                  )}
                  <span>
                    {item.title}
                    <small>
                      {item.id} · {item.type}
                    </small>
                  </span>
                  <ChevronRight size={16} />
                </Link>
              ))}
            {totals.review === 0 && <p>No samples are waiting for review.</p>}
          </aside>
        </div>
        <SubmissionMetrics
          submissions={workspace.submissions}
          period={workspace.period}
        />
        <div className="two-column dashboard-charts">
          <section className="glass panel">
            <div className="section-heading">
              <div>
                <h2 className="section-title">Moderation trends</h2>
                <p className="small muted">
                  Sample submissions · 1–7 December 2026
                </p>
              </div>
              <Link className="text-link" href="/analytics">
                View analytics
              </Link>
            </div>
            <div className="trend-key">
              {["Approved", "Review", "Blocked"].map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
            <TrendChart
              grouped
              breakdown
              data={moderationTrend(
                workspace.submissions,
                workspace.period.start,
                workspace.period.end,
              )}
              label="Sample approved, blocked and review submissions by day"
            />
          </section>
          <section className="glass panel">
            <div className="section-heading">
              <h2 className="section-title">Category distribution</h2>
            </div>
            <CategoryChart rows={categoryDistribution(workspace.submissions)} />
            <p className="chart-note">
              Category flags can overlap. Counts are derived from the sample
              submissions.
            </p>
          </section>
        </div>
        <section className="glass panel">
          <div className="section-heading">
            <h2 className="section-title">Recent moderation activities</h2>
            <Link className="text-link" href="/history">
              View history
            </Link>
          </div>
          <ActivityFeed
            submissions={workspace.submissions}
            activities={workspace.activities}
          />
        </section>
      </div>
    </>
  );
}
