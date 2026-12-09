"use client";

import Link from "next/link";

import { CategoryChart, TrendChart } from "@/components/analytics/charts";
import { ActivityFeed } from "@/components/dashboard/activity";
import { SubmissionMetrics } from "@/components/dashboard/metrics";
import { useWorkspace } from "@/components/preview/provider";
import { PageHeading } from "@/components/workspace/page-heading";
import { submissionTotals } from "@/lib/preview/selectors";

export function Dashboard() {
  const { workspace } = useWorkspace();
  const totals = submissionTotals(workspace.submissions);
  return (
    <>
      <PageHeading
        title="Dashboard"
        description="A sample week of content decisions, and the context behind them."
      >
        <Link href="/moderation/text" className="button button-primary">
          Prepare text
        </Link>
      </PageHeading>
      <div className="stack dashboard-stack">
        <section className="overview-lead glass">
          <div>
            <h2>Keep the next decision clear.</h2>
            <p>
              Explore the sample categories, compare a calmer alternative, or
              take a closer look at a pending review.
            </p>
            <div className="row wrap">
              <Link className="button button-secondary" href="/review-queue">
                Open review queue
              </Link>
              <Link className="text-link" href="/moderation/image">
                Prepare an image
              </Link>
            </div>
          </div>
          <div className="pending-summary">
            <strong className="number">{totals.review}</strong>
            <span className="muted small">sample items need a person</span>
          </div>
        </section>
        <SubmissionMetrics submissions={workspace.submissions} />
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
            <TrendChart
              submissions={workspace.submissions}
              start={workspace.period.start}
              end={workspace.period.end}
            />
          </section>
          <section className="glass panel">
            <div className="section-heading">
              <h2 className="section-title">Category distribution</h2>
            </div>
            <CategoryChart submissions={workspace.submissions} />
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
          <ActivityFeed activities={workspace.activities} />
        </section>
      </div>
    </>
  );
}
