"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ClipboardList,
  ListFilter,
  ShieldCheck,
  TimerReset,
} from "lucide-react";
import { SelectField } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { EmptyState, Notice } from "@/components/ui/feedback";
import { DataState } from "@/components/live/data";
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
import { useLiveQuery } from "@/hooks/use-live-query";
import { categories } from "@/services/admin";
import { reviewPageSchema, stageLabels } from "@/services/reviews";
import { categoryLabels } from "@/lib/moderation";

const defaults = {
  content_type: "",
  category: "",
  user_id: "",
  stage: "",
  priority: "",
  from_date: "",
  to_date: "",
  sort: "priority",
};

export function LiveReviewQueue() {
  const [filters, setFilters] = useState(defaults);
  const [offset, setOffset] = useState(0);
  const invalid = Boolean(
    filters.from_date && filters.to_date && filters.from_date > filters.to_date,
  );
  const query = new URLSearchParams({
    limit: "20",
    offset: String(offset),
    ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
  });
  const resource = useLiveQuery(`/reviews?${query}`, reviewPageSchema);
  const change = (key: keyof typeof defaults, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setOffset(0);
  };
  return (
    <WorkspacePage>
      <PageHero
        title="Human review queue"
        description="Review flagged evidence in priority order. Escalations need an administrator; additional review needs another reviewer."
        chips={
          <>
            <Chip live>Live queue</Chip>
            <Chip icon={ClipboardList}>Priority ordered</Chip>
            <Chip icon={ShieldCheck}>Policy evidence retained</Chip>
          </>
        }
      />
      <section className={`glass ${ui.filterBar}`}>
        <FilterHeading
          icon={ListFilter}
          title="Filter the queue"
          hint="Narrow by content, risk, review stage, or UTC submission date."
        />
        <div className={ui.filterGrid}>
          <SelectField
            id="queue-content-type"
            label="Content type"
            value={filters.content_type}
            onChange={(e) => change("content_type", e.target.value)}
          >
            <option value="">All types</option>
            <option value="text">Text</option>
            <option value="image">Image</option>
          </SelectField>
          <SelectField
            id="queue-detected-category"
            label="Detected category"
            value={filters.category}
            onChange={(e) => change("category", e.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {categoryLabels[category]}
              </option>
            ))}
          </SelectField>
          <label className="field">
            <span className="field-label">Submitter ID</span>
            <input
              className="input"
              type="number"
              min={1}
              max={Number.MAX_SAFE_INTEGER}
              value={filters.user_id}
              onChange={(e) => change("user_id", e.target.value)}
            />
          </label>
          <SelectField
            id="queue-review-stage"
            label="Review stage"
            value={filters.stage}
            onChange={(e) => change("stage", e.target.value)}
          >
            <option value="">All stages</option>
            {["standard", "second_review", "escalated"].map((stage) => (
              <option key={stage} value={stage}>
                {stageLabels[stage as keyof typeof stageLabels]}
              </option>
            ))}
          </SelectField>
          <SelectField
            id="queue-priority"
            label="Priority"
            value={filters.priority}
            onChange={(e) => change("priority", e.target.value)}
          >
            <option value="">All priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="normal">Normal</option>
          </SelectField>
          <SelectField
            id="queue-sort-by"
            label="Sort by"
            value={filters.sort}
            onChange={(e) => change("sort", e.target.value)}
          >
            <option value="priority">Priority, then oldest</option>
            <option value="severity">Highest severity</option>
            <option value="oldest">Oldest first</option>
            <option value="newest">Newest first</option>
          </SelectField>
          <label className="field">
            <span className="field-label">From date (UTC)</span>
            <input
              className="input"
              type="date"
              value={filters.from_date}
              onChange={(e) => change("from_date", e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">To date (UTC)</span>
            <input
              className="input"
              type="date"
              value={filters.to_date}
              onChange={(e) => change("to_date", e.target.value)}
            />
          </label>
          <div className={ui.filterAction}>
            <Button
              variant="secondary"
              onClick={() => {
                setFilters(defaults);
                setOffset(0);
              }}
            >
              Reset filters
            </Button>
          </div>
        </div>
        {invalid && (
          <Notice error>The start date must not follow the end date.</Notice>
        )}
      </section>
      {!invalid &&
        (resource.data ? (
          resource.data.items.length ? (
            <Panel index={0}>
              <PanelHeading
                icon={ClipboardList}
                title="Awaiting a human decision"
                subtitle="Flagged evidence ordered for a reviewer’s decision."
                aside={
                  <CountBadge>
                    {resource.data.total}{" "}
                    {resource.data.total === 1 ? "submission" : "submissions"}
                  </CountBadge>
                }
              />
              <div className="table-wrap">
                <table className="data-table responsive-table review-queue-table">
                  <thead>
                    <tr>
                      <th>Submission</th>
                      <th>Submitter</th>
                      <th>Category severity</th>
                      <th>Stage / priority</th>
                      <th>Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resource.data.items.map((row) => (
                      <tr key={row.id}>
                        <td data-label="Submission">
                          <Link
                            className="text-link"
                            href={`/live/reviews/${row.id}`}
                          >
                            Submission {row.id}
                          </Link>
                          <p className="muted small">
                            {row.content_type} · Human review
                          </p>
                        </td>
                        <td data-label="Submitter">
                          <strong>{row.submitter.username}</strong>
                          <p className="muted small">User {row.submitter.id}</p>
                        </td>
                        <td data-label="Category severity">
                          {row.scores ? (
                            <>
                              <div className="queue-scores">
                                {categories.map((category) => (
                                  <span key={category}>
                                    {categoryLabels[category]}:{" "}
                                    <strong>{row.scores![category]}</strong>
                                  </span>
                                ))}
                              </div>
                              <p className="muted small">
                                {row.detected_categories.length
                                  ? row.detected_categories
                                      .map((c) => categoryLabels[c])
                                      .join(", ")
                                  : "No category flags"}
                              </p>
                            </>
                          ) : (
                            <span className="muted">Analysis unavailable</span>
                          )}
                        </td>
                        <td data-label="Stage / priority">
                          <span
                            className={`priority-badge priority-${row.priority}`}
                          >
                            {row.priority}
                          </span>
                          <p className="small">{stageLabels[row.stage]}</p>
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
                <span className={ui.paginationSummary}>
                  <TimerReset size={15} aria-hidden="true" />
                  <span>
                    Showing {offset + 1}–{offset + resource.data.items.length}{" "}
                    of {resource.data.total}
                  </span>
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
              <EmptyState
                title="No submissions awaiting review"
                description="Clear filters to check the full queue, or return when new content needs a decision."
              >
                <Button
                  variant="secondary"
                  onClick={() => {
                    setFilters(defaults);
                    setOffset(0);
                  }}
                >
                  Clear filters
                </Button>
              </EmptyState>
            </Panel>
          )
        ) : (
          <Panel index={0}>
            <DataState {...resource} />
          </Panel>
        ))}
    </WorkspacePage>
  );
}
