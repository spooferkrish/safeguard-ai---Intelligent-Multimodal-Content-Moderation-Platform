"use client";

import { useState } from "react";
import { ListFilter, LockKeyhole, ScrollText } from "lucide-react";
import { SelectField } from "@/components/ui/field";
import { DataState } from "@/components/live/data";
import { AuditTable } from "@/components/live/audit-table";
import {
  Chip,
  CountBadge,
  FilterHeading,
  PageHero,
  Panel,
  PanelHeading,
  WorkspacePage,
} from "@/components/live/workspace-ui";
import ui from "@/components/live/workspace-ui.module.css";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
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
    <WorkspacePage>
      <PageHero
        title="Audit logs"
        description="Authentication, submissions, moderation, review, and administrative actions. Sensitive payloads are withheld."
        chips={
          <>
            <Chip icon={ScrollText}>Sanitized event trail</Chip>
            <Chip icon={LockKeyhole}>Sensitive payloads withheld</Chip>
          </>
        }
      />
      <form
        className={`glass ${ui.filterBar}`}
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
        <FilterHeading
          icon={ListFilter}
          title="Filter audit events"
          hint="Filter by actor, activity family, record, or UTC date range."
        />
        <div className={`${ui.filterGrid} ${ui.filterGridThree}`}>
          <label className="field">
            <span className="field-label">Actor ID</span>
            <input
              className="input"
              type="number"
              min={1}
              max={Number.MAX_SAFE_INTEGER}
              value={draft.actor_id}
              onChange={(event) => change("actor_id", event.target.value)}
            />
          </label>
          <SelectField
            id="audit-activity"
            label="Activity"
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
          </SelectField>
          <SelectField
            id="audit-record-type"
            label="Record type"
            value={draft.entity_type}
            onChange={(event) => change("entity_type", event.target.value)}
          >
            <option value="">All records</option>
            <option value="user">User</option>
            <option value="submission">Submission</option>
            <option value="rewrite">Rewrite</option>
            <option value="policy">Policy</option>
          </SelectField>
          <label className="field">
            <span className="field-label">Record ID</span>
            <input
              className="input"
              maxLength={80}
              value={draft.entity_id}
              onChange={(event) => change("entity_id", event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">From date (UTC)</span>
            <input
              className="input"
              type="date"
              value={draft.from_date}
              onChange={(event) => change("from_date", event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">To date (UTC)</span>
            <input
              className="input"
              type="date"
              value={draft.to_date}
              onChange={(event) => change("to_date", event.target.value)}
            />
          </label>
        </div>
        <div className={ui.filterActions}>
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
        {error && <Notice error>{error}</Notice>}
      </form>
      {resource.data ? (
        <Panel index={0}>
          <PanelHeading
            icon={ScrollText}
            title="Recorded events"
            subtitle="Newest matching audit events first. Payloads are redacted before storage."
            aside={
              <CountBadge>
                {resource.data.total}{" "}
                {resource.data.total === 1 ? "event" : "events"}
              </CountBadge>
            }
          />
          <AuditTable items={resource.data.items} />
          <div className="pagination">
            <span role="status">
              {resource.data.total}{" "}
              {resource.data.total === 1 ? "event" : "events"}
            </span>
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
        </Panel>
      ) : (
        <Panel index={0}>
          <DataState {...resource} />
        </Panel>
      )}
    </WorkspacePage>
  );
}
