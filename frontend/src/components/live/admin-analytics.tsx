"use client";

import Link from "next/link";
import { useState } from "react";
import { DataState } from "@/components/live/data";
import { CategoryChart, TrendChart } from "@/components/analytics/charts";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import { useLiveQuery } from "@/hooks/use-live-query";
import { analyticsRangeSchema, defaultAnalyticsRange } from "@/lib/analytics";
import { categoryLabels } from "@/lib/preview/schema";
import {
  categoryAnalyticsSchema,
  moderatorAnalyticsSchema,
  overviewSchema,
  trendsSchema,
} from "@/services/admin";
import { reviewOutcomeLabels } from "@/services/workspace";

export function AdminAnalytics() {
  const [range, setRange] = useState(() => defaultAnalyticsRange());
  const [draft, setDraft] = useState(range);
  const [error, setError] = useState("");
  const [offset, setOffset] = useState(0);
  const query = new URLSearchParams(range);
  const overview = useLiveQuery(`/analytics/overview?${query}`, overviewSchema);
  const trends = useLiveQuery(`/analytics/trends?${query}`, trendsSchema);
  const categories = useLiveQuery(
    `/analytics/categories?${query}`,
    categoryAnalyticsSchema,
  );
  const moderators = useLiveQuery(
    `/analytics/moderators?${query}&limit=10&offset=${offset}`,
    moderatorAnalyticsSchema,
  );
  const chartData = trends.data?.items.map((day) => ({
    date: day.date,
    total: day.total,
    approved: day.by_status.approved,
    blocked: day.by_status.blocked,
    review: day.by_status.review,
  }));
  return (
    <>
      <PageHeading
        title="Moderation dashboard"
        description="Original evidence, current outcomes, and the people making moderation decisions."
      >
        <Link className="button button-primary" href="/live/reviews">
          Open review queue
        </Link>
      </PageHeading>
      <div className="stack">
        <form
          className="glass panel dashboard-filter"
          onSubmit={(event) => {
            event.preventDefault();
            const parsed = analyticsRangeSchema.safeParse(draft);
            if (!parsed.success) {
              setError(
                parsed.error.issues[0]?.message ?? "Check the date range.",
              );
              return;
            }
            setRange(parsed.data);
            setOffset(0);
            setError("");
          }}
        >
          <label className="field">
            From date (UTC)
            <input
              className="input"
              type="date"
              required
              value={draft.from_date}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  from_date: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            To date (UTC)
            <input
              className="input"
              type="date"
              required
              value={draft.to_date}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  to_date: event.target.value,
                }))
              }
            />
          </label>
          <Button type="submit">Apply dates</Button>
          <Button
            variant="secondary"
            onClick={() => {
              const current = defaultAnalyticsRange();
              setRange(current);
              setDraft(current);
              setOffset(0);
              setError("");
            }}
          >
            Last 30 days
          </Button>
          {error && (
            <div className="dashboard-filter-error">
              <Notice error>{error}</Notice>
            </div>
          )}
        </form>
        <p className="small muted">
          Showing {range.from_date} through {range.to_date} (UTC). Submission
          metrics use creation dates; reviewer activity uses action dates.
        </p>
        <DataState {...overview} />
        {overview.data && (
          <>
            <div className="live-metric-grid">
              {(
                [
                  ["Total submissions", overview.data.total],
                  ["Approved submissions", overview.data.by_status.approved],
                  ["Blocked / rejected", overview.data.by_status.blocked],
                  ["Pending reviews", overview.data.by_status.review],
                  ["High-risk submissions", overview.data.high_risk_count],
                ] as const
              ).map(([label, value]) => (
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
            <p className="muted small">
              High risk means original severity 6 or above.{" "}
              {overview.data.unassessed_count} submissions have no completed
              analysis. Blocked totals include automatic policy blocks and human
              rejections.
            </p>
            {overview.data.total === 0 && (
              <Notice>
                No submissions were created in this period. Reviewer activity
                can include older submissions.
              </Notice>
            )}
          </>
        )}
        <div className="two-column canvas-columns">
          <section className="glass panel stack">
            <div className="section-heading">
              <h2 className="section-title">Moderation trends</h2>
              <span className="small muted">Daily volume</span>
            </div>
            <DataState {...trends} />
            {chartData && (
              <TrendChart
                data={chartData}
                label="Live submissions by UTC creation date and current outcome"
              />
            )}
            <p className="small muted">
              Totals include processing and failed submissions. Outcomes reflect
              the current status of each submission.
            </p>
          </section>
          <section className="glass panel stack">
            <h2 className="section-title">Category distribution</h2>
            <DataState {...categories} />
            {categories.data && (
              <>
                <CategoryChart
                  rows={categories.data.items.map((row) => ({
                    category: row.category,
                    count: row.flagged_count,
                  }))}
                />
                <p className="small muted">
                  Categories overlap. {categories.data.assessed_count}{" "}
                  submissions have original analysis.
                </p>
                <details className="chart-data small">
                  <summary>View severity distribution</summary>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Category</th>
                          <th>Severity</th>
                          <th>Submissions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {categories.data.items.flatMap((row) =>
                          Object.entries(row.severity_counts).map(
                            ([level, count]) => (
                              <tr key={`${row.category}-${level}`}>
                                <td>{categoryLabels[row.category]}</td>
                                <td>{level}</td>
                                <td>{count}</td>
                              </tr>
                            ),
                          ),
                        )}
                      </tbody>
                    </table>
                  </div>
                </details>
              </>
            )}
          </section>
        </div>
        <section className="glass panel stack">
          <h2 className="section-title">Reviewer activity</h2>
          <DataState {...moderators} />
          {moderators.data && (
            <>
              {moderators.data.moderators.items.length ? (
                <div className="table-wrap">
                  <table className="data-table responsive-table">
                    <thead>
                      <tr>
                        <th>Reviewer</th>
                        <th>Actions</th>
                        <th>Submissions</th>
                        <th>Approved</th>
                        <th>Rejected</th>
                        <th>Escalated</th>
                        <th>Additional review</th>
                      </tr>
                    </thead>
                    <tbody>
                      {moderators.data.moderators.items.map((row) => (
                        <tr key={row.moderator_id}>
                          <td data-label="Reviewer">
                            <strong>{row.username}</strong>
                            {!row.is_active && (
                              <p className="muted small">Inactive account</p>
                            )}
                          </td>
                          <td data-label="Actions">{row.total_actions}</td>
                          <td data-label="Submissions">
                            {row.submissions_reviewed}
                          </td>
                          <td data-label="Approved">
                            {row.action_counts.approve}
                          </td>
                          <td data-label="Rejected">
                            {row.action_counts.reject}
                          </td>
                          <td data-label="Escalated">
                            {row.action_counts.escalate}
                          </td>
                          <td data-label="Additional review">
                            {row.action_counts.request_review}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="muted">No reviewer actions in this period.</p>
              )}
              <div className="pagination">
                <span>
                  {moderators.data.moderators.total} reviewers with recorded
                  activity
                </span>
                <div className="row">
                  <Button
                    variant="secondary"
                    disabled={!offset}
                    onClick={() => setOffset(Math.max(0, offset - 10))}
                  >
                    Previous reviewers
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={offset + 10 >= moderators.data.moderators.total}
                    onClick={() => setOffset(offset + 10)}
                  >
                    Next reviewers
                  </Button>
                </div>
              </div>
            </>
          )}
        </section>
        <section className="glass panel stack">
          <h2 className="section-title">Recent moderator activities</h2>
          <DataState {...moderators} />
          {moderators.data &&
            (moderators.data.recent_actions.length ? (
              <ol className="live-activity-list">
                {moderators.data.recent_actions.map((action) => (
                  <li key={action.id}>
                    <div>
                      <strong>{action.moderator_username}</strong>
                      <p>
                        {reviewOutcomeLabels[action.action]}{" "}
                        <Link
                          className="text-link"
                          href={`/live/reviews/${action.submission_id}`}
                        >
                          submission {action.submission_id}
                        </Link>
                      </p>
                    </div>
                    <time className="small muted" dateTime={action.created_at}>
                      {new Date(action.created_at).toLocaleString()}
                    </time>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted">
                No moderator activity recorded in this period.
              </p>
            ))}
        </section>
      </div>
    </>
  );
}
