"use client";

import { useState } from "react";
import { DataState } from "@/components/live/data";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/workspace/page-heading";
import { useLiveQuery } from "@/hooks/use-live-query";
import { auditPageSchema } from "@/services/admin";

export function AdminAudits() {
  const [offset, setOffset] = useState(0);
  const resource = useLiveQuery(
    `/admin/audit-logs?limit=20&offset=${offset}`,
    auditPageSchema,
  );
  return (
    <>
      <PageHeading
        title="Audit logs"
        description="Authentication, moderation, review, and administrative actions. Sensitive payloads are withheld."
      />
      <section className="glass panel stack">
        <DataState {...resource} />
        {resource.data && (
          <>
            <div className="table-wrap">
              <table className="data-table responsive-table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Record</th>
                  </tr>
                </thead>
                <tbody>
                  {resource.data.items.map((entry) => (
                    <tr key={entry.id}>
                      <td data-label="When">
                        {new Date(entry.created_at).toLocaleString()}
                      </td>
                      <td data-label="Actor">
                        {entry.user_id
                          ? `User ${entry.user_id}`
                          : "System / anonymous"}
                      </td>
                      <td data-label="Action">{entry.action}</td>
                      <td data-label="Record">
                        {entry.entity_type} {entry.entity_id}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!resource.data.items.length && (
              <p className="muted">No audit events recorded.</p>
            )}
            <div className="pagination">
              <span>{resource.data.total} events</span>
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
        )}
      </section>
    </>
  );
}
