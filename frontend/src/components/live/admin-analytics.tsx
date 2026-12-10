"use client";

import { useState } from "react";
import { DataState } from "@/components/live/data";
import { PageHeading } from "@/components/workspace/page-heading";
import { useLiveQuery } from "@/hooks/use-live-query";
import { overviewSchema } from "@/services/admin";
import { statusLabels } from "@/services/workspace";

export function AdminAnalytics() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const invalid = Boolean(from && to && from > to);
  const query = new URLSearchParams({
    ...(!invalid && from ? { from_date: from } : {}),
    ...(!invalid && to ? { to_date: to } : {}),
  });
  const resource = useLiveQuery(`/analytics/overview?${query}`, overviewSchema);
  return (
    <>
      <PageHeading
        title="Moderation analytics"
        description="Organization-wide totals from stored submissions and their original category evidence."
      />
      <div className="stack">
        <section className="glass panel row wrap">
          <label className="field">
            From date (UTC)
            <input
              className="input"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label className="field">
            To date (UTC)
            <input
              className="input"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
          {invalid && (
            <p className="field-error" role="alert">
              The start date must not follow the end date.
            </p>
          )}
        </section>
        <DataState {...resource} />
        {resource.data && !invalid && (
          <>
            <section
              className="glass panel live-score-grid"
              aria-label="Submission totals"
            >
              {[
                ["All submissions", resource.data.total],
                ["Approved", resource.data.by_status.approved ?? 0],
                ["Human review", resource.data.by_status.review ?? 0],
                ["Blocked", resource.data.by_status.blocked ?? 0],
              ].map(([label, value]) => (
                <div key={label}>
                  <h2 className="small muted">{label}</h2>
                  <p className="metric-value number">{value}</p>
                </div>
              ))}
            </section>
            <div className="equal-columns">
              <section className="glass panel stack">
                <h2 className="section-title">Status breakdown</h2>
                {Object.entries(statusLabels).map(([key, label]) => (
                  <div className="section-heading" key={key}>
                    <span>{label}</span>
                    <span className="number">
                      {resource.data?.by_status[key] ?? 0}
                    </span>
                  </div>
                ))}
              </section>
              <section className="glass panel stack">
                <h2 className="section-title">Flagged categories</h2>
                {Object.entries(resource.data.category_flags).map(
                  ([key, value]) => (
                    <div className="section-heading" key={key}>
                      <span>{key}</span>
                      <span className="number">{value}</span>
                    </div>
                  ),
                )}
                <p className="muted small">
                  Categories overlap. {resource.data.unassessed_count}{" "}
                  submissions have no completed analysis.
                </p>
              </section>
            </div>
            <section className="glass panel stack">
              <h2 className="section-title">Daily submissions (UTC)</h2>
              {resource.data.daily_submissions.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th className="number">Submissions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resource.data.daily_submissions.map((day) => (
                        <tr key={day.date}>
                          <td>{day.date}</td>
                          <td className="number">{day.total}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="muted">No submissions in this period.</p>
              )}
            </section>
          </>
        )}
      </div>
    </>
  );
}
