"use client";

import { useState } from "react";
import { ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuditTable } from "@/components/live/audit-table";
import { DataState } from "@/components/live/data";
import { Panel, PanelHeading } from "@/components/live/workspace-ui";
import ui from "@/components/live/workspace-ui.module.css";
import { useLiveQuery } from "@/hooks/use-live-query";
import { auditPageSchema } from "@/services/admin";

export function ReviewAudits({ id }: { id: number }) {
  const [offset, setOffset] = useState(0);
  const resource = useLiveQuery(
    `/reviews/${id}/audit-logs?limit=20&offset=${offset}`,
    auditPageSchema,
  );
  return (
    <Panel index={5}>
      <PanelHeading
        icon={ScrollText}
        title="Submission audit history"
        subtitle="Events for this submission and its rewrites. Sensitive payloads are withheld."
      />
      <div className={ui.panelBody}>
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
      </div>
    </Panel>
  );
}
