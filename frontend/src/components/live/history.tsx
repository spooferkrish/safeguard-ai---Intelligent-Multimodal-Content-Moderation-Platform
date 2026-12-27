"use client";

import Link from "next/link";
import { useState } from "react";
import { SelectField } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { WorkspaceHero } from "./workspace-hero";
import styles from "./workspace-page.module.css";
import { Archive, Plus } from "lucide-react";
import { DataState } from "@/components/live/data";
import { useLiveQuery } from "@/hooks/use-live-query";
import { submissionPageSchema, statusLabels } from "@/services/workspace";

export function LiveHistory({ all = false }: { all?: boolean }) {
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
    `${all ? "/admin/submissions" : "/submissions"}?${query}`,
    submissionPageSchema,
  );
  return (
    <div className={styles.workspace}>
      <WorkspaceHero
        art="history"
        title={all ? "All submissions" : "My submission history"}
        description={
          all
            ? "Inspect stored content and its current moderation status."
            : "Find a past submission and open its moderation result."
        }
      />
      <section
        className={`${styles.surface} ${styles.stack} ${styles.archive}`}
      >
        <div className={styles.toolbar}>
          <h2>
            <Archive aria-hidden="true" />
            Submissions
          </h2>
          <Link className="button button-primary" href="/live/moderation/text">
            <Plus size={16} aria-hidden="true" />
            Analyze new text
          </Link>
        </div>
        <div className={styles.filters}>
          <SelectField
            id="history-status"
            label="Status"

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
          </SelectField>
          <SelectField
            id="history-content-type"
            label="Content type"

            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setOffset(0);
            }}
          >
            <option value="">All types</option>
            <option value="text">Text</option>
            <option value="image">Image</option>
          </SelectField>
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
                            href={`/live/submissions/${row.id}`}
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
              title="No submissions found"
              description="Analyze text or an image, or try another filter."
            />
          ))}
      </section>
    </div>
  );
}
