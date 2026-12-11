"use client";

import { useState } from "react";

import { CategoryChart, TrendChart } from "@/components/analytics/charts";
import { SubmissionMetrics } from "@/components/dashboard/metrics";
import { useWorkspace } from "@/components/preview/provider";
import { Button } from "@/components/ui/button";
import { EmptyState, Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import {
  categoryDistribution,
  moderationTrend,
  filterSubmissions,
} from "@/lib/preview/selectors";

export function Analytics() {
  const { workspace } = useWorkspace();
  const [start, setStart] = useState(workspace.period.start);
  const [end, setEnd] = useState(workspace.period.end);
  const valid =
    start >= workspace.period.start &&
    end <= workspace.period.end &&
    start <= end;
  const submissions = valid
    ? filterSubmissions(workspace.submissions, { start, end })
    : [];
  return (
    <>
      <PageHeading
        title="Analytics"
        description="Patterns from the sample submissions. Every figure comes from the same records."
      />
      <div className="stack">
        <section className="glass panel">
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <div className="field">
              <label htmlFor="analytics-start">Sample period from (UTC)</label>
              <input
                type="date"
                className="input"
                id="analytics-start"
                min={workspace.period.start}
                max={end || workspace.period.end}
                value={start}
                onChange={(event) => setStart(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="analytics-end">Sample period to (UTC)</label>
              <input
                type="date"
                className="input"
                id="analytics-end"
                min={start || workspace.period.start}
                max={workspace.period.end}
                value={end}
                onChange={(event) => setEnd(event.target.value)}
              />
            </div>
            <Button
              variant="secondary"
              onClick={() => {
                setStart(workspace.period.start);
                setEnd(workspace.period.end);
              }}
            >
              Reset dates
            </Button>
          </div>
        </section>
        {!valid ? (
          <Notice error>
            Choose an ordered date range within {workspace.period.start} to{" "}
            {workspace.period.end}.
          </Notice>
        ) : (
          <>
            <SubmissionMetrics submissions={submissions} />
            {!submissions.length && (
              <section className="glass">
                <EmptyState
                  title="No sample submissions in this range"
                  description="Choose another date in the sample week."
                />
              </section>
            )}
            <section className="glass panel">
              <div className="section-heading">
                <div>
                  <h2 className="section-title">Submission volume</h2>
                  <p className="small muted">
                    Daily sample submissions, in UTC
                  </p>
                </div>
              </div>
              <TrendChart
                data={moderationTrend(submissions, start, end)}
                label="Sample submissions by date, in UTC"
              />
            </section>
            <div className="two-column">
              <section className="glass panel">
                <div className="section-heading">
                  <h2 className="section-title">Outcomes over time</h2>
                </div>
                <div className="row wrap small" style={{ marginBottom: 12 }}>
                  <span className="status-badge status-approved">Approved</span>
                  <span className="status-badge status-review">
                    Needs review
                  </span>
                  <span className="status-badge status-blocked">Blocked</span>
                </div>
                <TrendChart
                  data={moderationTrend(submissions, start, end)}
                  label="Sample approved, blocked and review submissions by day"
                  breakdown
                />
              </section>
              <section className="glass panel">
                <div className="section-heading">
                  <h2 className="section-title">Category flags</h2>
                </div>
                <CategoryChart rows={categoryDistribution(submissions)} />
                <p className="chart-note">
                  A submission can have more than one category flag. These
                  counts are not exclusive shares.
                </p>
              </section>
            </div>
          </>
        )}
      </div>
    </>
  );
}
