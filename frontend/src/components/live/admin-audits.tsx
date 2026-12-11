"use client";

import { useState } from "react";
import { DataState } from "@/components/live/data";
import { AuditTable } from "@/components/live/audit-table";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import { useLiveQuery } from "@/hooks/use-live-query";
import { auditPageSchema } from "@/services/admin";

const defaults = {
  actor_id: "",
  action_prefix: "",
  entity_type: "",
  entity_id: "",
  from_date: "",
  to_date: "",
};
export function AdminAudits() {
  const [filters, setFilters] = useState(defaults);
  const [draft, setDraft] = useState(defaults);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState("");
  const query = new URLSearchParams({
    limit: "20",
    offset: String(offset),
    ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
  });
  const resource = useLiveQuery(`/admin/audit-logs?${query}`, auditPageSchema);
  const change = (key: keyof typeof defaults, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));
  return (
    <>
      <PageHeading
        title="Audit logs"
        description="Authentication, submissions, moderation, review, and administrative actions. Sensitive payloads are withheld."
      />
      <section className="glass panel stack">
        <form
          className="review-filters"
          onSubmit={(event) => {
            event.preventDefault();
            if (
              draft.from_date &&
              draft.to_date &&
              draft.from_date > draft.to_date
            ) {
              setError("The start date must not follow the end date.");
              return;
            }
            setFilters(draft);
            setOffset(0);
            setError("");
          }}
        >
          <label className="field">
            Actor ID
            <input
              className="input"
              type="number"
              min={1}
              max={Number.MAX_SAFE_INTEGER}
              value={draft.actor_id}
              onChange={(event) => change("actor_id", event.target.value)}
            />
          </label>
          <label className="field">
            Activity
            <select
              className="select"
              value={draft.action_prefix}
              onChange={(event) => change("action_prefix", event.target.value)}
            >
              <option value="">All activity</option>
              <option value="auth.">Authentication</option>
              <option value="submission.">Submission creation</option>
              <option value="moderation.">AI moderation</option>
              <option value="rewrite.">AI rewrites</option>
              <option value="review.">Human reviews</option>
              <option value="policy.">Policy changes</option>
              <option value="admin.">Account administration</option>
            </select>
          </label>
          <label className="field">
            Record type
            <select
              className="select"
              value={draft.entity_type}
              onChange={(event) => change("entity_type", event.target.value)}
            >
              <option value="">All records</option>
              <option value="user">User</option>
              <option value="submission">Submission</option>
              <option value="rewrite">Rewrite</option>
              <option value="policy">Policy</option>
            </select>
          </label>
          <label className="field">
            Record ID
            <input
              className="input"
              maxLength={80}
              value={draft.entity_id}
              onChange={(event) => change("entity_id", event.target.value)}
            />
          </label>
          <label className="field">
            From date (UTC)
            <input
              className="input"
              type="date"
              value={draft.from_date}
              onChange={(event) => change("from_date", event.target.value)}
            />
          </label>
          <label className="field">
            To date (UTC)
            <input
              className="input"
              type="date"
              value={draft.to_date}
              onChange={(event) => change("to_date", event.target.value)}
            />
          </label>
          <div className="row wrap">
            <Button type="submit">Apply filters</Button>
            <Button
              variant="secondary"
              onClick={() => {
                setFilters(defaults);
                setDraft(defaults);
                setOffset(0);
                setError("");
              }}
            >
              Reset filters
            </Button>
          </div>
        </form>
        {error && <Notice error>{error}</Notice>}
        <DataState {...resource} />
        {resource.data && (
          <>
            <AuditTable items={resource.data.items} />
            <div className="pagination">
              <span role="status">{resource.data.total} events</span>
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
