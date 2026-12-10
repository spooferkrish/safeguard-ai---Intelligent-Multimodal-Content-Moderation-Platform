"use client";

import { useState } from "react";
import { useIdentity } from "@/components/auth/session";
import { DataState } from "@/components/live/data";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import { useLiveQuery } from "@/hooks/use-live-query";
import { type Role, type User, userSchema } from "@/lib/auth";
import { userPageSchema } from "@/services/admin";
import { requestLive } from "@/services/live-moderation";

function UserRow({
  user,
  self,
  reload,
}: {
  user: User;
  self: boolean;
  reload: () => void;
}) {
  const [role, setRole] = useState<Role>(user.role);
  const [active, setActive] = useState(user.is_active);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <tr>
      <td data-label="Account">
        <strong>{user.username}</strong>
        <p className="small muted">{user.email}</p>
        {self && <span className="small muted">Your account</span>}
      </td>
      <td data-label="Role">
        <select
          className="select"
          aria-label={`Role for ${user.username}`}
          value={role}
          disabled={self || busy}
          onChange={(event) => setRole(event.target.value as Role)}
        >
          <option value="user">User</option>
          <option value="moderator">Moderator</option>
          <option value="admin">Admin</option>
        </select>
      </td>
      <td data-label="Status">
        <label className="row">
          <input
            type="checkbox"
            aria-label={`Active account ${user.username}`}
            checked={active}
            disabled={self || busy}
            onChange={(event) => setActive(event.target.checked)}
          />
          Active
        </label>
      </td>
      <td data-label="Action">
        <Button
          variant="secondary"
          disabled={
            self || busy || (role === user.role && active === user.is_active)
          }
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await requestLive(`/admin/users/${user.id}`, userSchema, {
                method: "PATCH",
                body: { role, is_active: active },
              });
              reload();
            } catch (failure) {
              setError(
                failure instanceof Error
                  ? failure.message
                  : "Could not update the account.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Saving…" : "Save account"}
        </Button>
        {error && <Notice error>{error}</Notice>}
      </td>
    </tr>
  );
}

export function AdminUsers() {
  const { user } = useIdentity();
  const [offset, setOffset] = useState(0);
  const resource = useLiveQuery(
    `/admin/users?limit=20&offset=${offset}`,
    userPageSchema,
  );
  return (
    <>
      <PageHeading
        title="User management"
        description="Assign staff access and manage active accounts. New registrations always start as users."
      />
      <section className="glass panel stack">
        <Notice>
          Role or status changes revoke the affected account’s sessions. Your
          own administrator access is protected.
        </Notice>
        <DataState {...resource} />
        {resource.data && (
          <>
            <div className="table-wrap">
              <table className="data-table responsive-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {resource.data.items.map((row) => (
                    <UserRow
                      key={row.id}
                      user={row}
                      self={row.id === user.id}
                      reload={resource.reload}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <span>{resource.data.total} accounts</span>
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
