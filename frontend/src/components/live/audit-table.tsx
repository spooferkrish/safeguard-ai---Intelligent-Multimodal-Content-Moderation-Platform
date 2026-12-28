import type { z } from "zod";
import { auditPageSchema } from "@/services/admin";
import ui from "./workspace-ui.module.css";

export function AuditTable({
  items,
}: {
  items: z.infer<typeof auditPageSchema>["items"];
}) {
  if (!items.length) return <p className="muted">No audit events recorded.</p>;
  return (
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
          {items.map((entry) => (
            <tr key={entry.id}>
              <td data-label="When">
                <span className={ui.monoTime}>
                  {new Date(entry.created_at).toLocaleString()}
                </span>
              </td>
              <td data-label="Actor">
                {entry.actor_username
                  ? `${entry.actor_username} (User ${entry.user_id})`
                  : entry.user_id
                    ? `User ${entry.user_id}`
                    : "System / anonymous"}
              </td>
              <td data-label="Action">
                <code className={ui.codeChip}>{entry.action}</code>
              </td>
              <td data-label="Record">
                <span className={ui.recordChip}>
                  <strong>{entry.entity_type}</strong> {entry.entity_id}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
