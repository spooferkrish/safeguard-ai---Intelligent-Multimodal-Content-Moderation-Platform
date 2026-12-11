import type { z } from "zod";
import { auditPageSchema } from "@/services/admin";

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
                {new Date(entry.created_at).toLocaleString()}
              </td>
              <td data-label="Actor">
                {entry.actor_username
                  ? `${entry.actor_username} (User ${entry.user_id})`
                  : entry.user_id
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
  );
}
