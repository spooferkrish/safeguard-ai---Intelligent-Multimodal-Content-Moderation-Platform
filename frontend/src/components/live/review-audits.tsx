"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { AuditTable } from "@/components/live/audit-table";
import { DataState } from "@/components/live/data";
import { useLiveQuery } from "@/hooks/use-live-query";
import { auditPageSchema } from "@/services/admin";

export function ReviewAudits({ id }: { id: number }) {
  const [offset, setOffset] = useState(0);
  const resource = useLiveQuery(
    `/reviews/${id}/audit-logs?limit=20&offset=${offset}`,
    auditPageSchema,
  );
  return (
    <section className="glass panel stack">
      <h2 className="section-title">Submission audit history</h2>
      <p className="small muted">
        Events for this submission and its rewrites. Sensitive payloads are
        withheld.
      </p>
      <DataState {...resource} />
      {resource.data && (
        <>
          <AuditTable items={resource.data.items} />
          <div className="pagination">
            <span>{resource.data.total} events</span>
            <div className="row">
              <Button
                variant="secondary"
                disabled={!offset}
                onClick={() => setOffset(Math.max(0, offset - 20))}
              >
                Previous events
              </Button>
              <Button
                variant="secondary"
                disabled={offset + 20 >= resource.data.total}
                onClick={() => setOffset(offset + 20)}
              >
                Next events
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
