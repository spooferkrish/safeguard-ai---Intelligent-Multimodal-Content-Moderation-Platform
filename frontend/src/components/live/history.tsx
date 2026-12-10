"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import { DataState } from "@/components/live/data";
import { useLiveQuery } from "@/hooks/use-live-query";
import { submissionPageSchema, statusLabels } from "@/services/workspace";

export function LiveHistory({
  all = false,
  reviews = false,
}: {
  all?: boolean;
  reviews?: boolean;
}) {
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [offset, setOffset] = useState(0);
  const query = new URLSearchParams({
    limit: "20",
    offset: String(offset),
    ...(status ? { status } : {}),
    ...(type ? { content_type: type } : {}),
  });
  const resource = useLiveQuery(
    `${reviews ? "/reviews" : all ? "/admin/submissions" : "/submissions"}?${query}`,
    submissionPageSchema,
  );
  return (
    <>
      <PageHeading
        title={
          reviews
            ? "Human review queue"
            : all
              ? "All submissions"
              : "My submission history"
        }
        description={
          reviews
            ? "Inspect flagged content and record a human decision. Comments are visible to submitters."
            : all
              ? "Inspect stored content and its current moderation status."
              : "Your content and decisions, kept together."
        }
      >
        <Link className="button button-primary" href="/live/moderation/text">
          Analyze new text
        </Link>
      </PageHeading>
      <section className="glass panel stack">
        <div className="row wrap">
          {!reviews && (
            <label className="field">
              Status
              <select
                className="select"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setOffset(0);
                }}
              >
                <option value="">All statuses</option>
                {Object.entries(statusLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="field">
            Content type
            <select
              className="select"
              value={type}
              onChange={(event) => {
                setType(event.target.value);
                setOffset(0);
              }}
            >
              <option value="">All types</option>
              <option value="text">Text</option>
              <option value="image">Image</option>
            </select>
          </label>
        </div>
        <DataState {...resource} />
        {resource.data &&
          (resource.data.items.length ? (
            <>
              <div className="table-wrap">
                <table className="data-table responsive-table">
                  <thead>
                    <tr>
                      <th>Submission</th>
                      <th>Type</th>
                      <th>Status</th>
                      <th>Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resource.data.items.map((row) => (
                      <tr key={row.id}>
                        <td data-label="Submission">
                          <Link
                            className="text-link"
                            href={`/live/${reviews ? "reviews" : "submissions"}/${row.id}`}
                          >
                            Submission {row.id}
                          </Link>
                          {all && (
                            <small className="muted">
                              {" "}
                              · User {row.user_id}
                            </small>
                          )}
                        </td>
                        <td data-label="Type">{row.content_type}</td>
                        <td data-label="Status">
                          <span className={`status-badge status-${row.status}`}>
                            {statusLabels[row.status]}
                          </span>
                        </td>
                        <td data-label="Submitted">
                          {new Date(row.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pagination">
                <span>{resource.data.total} submissions</span>
                <div className="row">
                  <Button
                    variant="secondary"
                    disabled={!offset}
                    onClick={() => setOffset(Math.max(0, offset - 20))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={offset + 20 >= resource.data.total}
                    onClick={() => setOffset(offset + 20)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <EmptyState
              title={reviews ? "No pending reviews" : "No submissions found"}
              description="Analyze text or an image, or try another filter."
            />
          ))}
      </section>
    </>
  );
}
