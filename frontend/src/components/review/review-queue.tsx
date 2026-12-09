"use client";

import Link from "next/link";
import { useState } from "react";

import { SeverityIndicators } from "@/components/moderation/evidence";
import { SubmissionEvidence } from "@/components/moderation/submission-evidence";
import { useWorkspace } from "@/components/preview/provider";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import { displayDate, filterSubmissions } from "@/lib/preview/selectors";

export function ReviewQueue() {
  const { workspace, act } = useWorkspace();
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"" | "text" | "image">("");
  const [selected, setSelected] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [decision, setDecision] = useState<"approved" | "blocked" | null>(null);
  const rows = filterSubmissions(workspace.submissions, {
    search,
    type,
    outcome: "review",
  });
  const item = rows.find((item) => item.id === selected) ?? rows[0];
  const note = item ? (notes[item.id] ?? "") : "";
  function decide() {
    if (!item || !decision) return;
    act(
      {
        type: "review",
        id: item.id,
        outcome: decision,
        note: note.trim(),
        occurredAt: new Date().toISOString(),
      },
      `Sample ${item.id} marked ${decision}. Dashboard, history and queue updated in this preview only.`,
    );
    setDecision(null);
    setNotes((previous) => {
      const remaining = { ...previous };
      delete remaining[item.id];
      return remaining;
    });
    setSelected(null);
  }
  return (
    <>
      <PageHeading
        title="Human review queue"
        description="Look at the context before making a temporary sample decision."
      >
        <Link className="button button-secondary" href="/history">
          View all submissions
        </Link>
      </PageHeading>
      <div className="toolbar">
        <div className="field search-field">
          <label htmlFor="review-search">Search pending reviews</label>
          <input
            className="input"
            id="review-search"
            placeholder="Search by title, ID or content"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="review-type">Content type</label>
          <select
            id="review-type"
            className="select"
            value={type}
            onChange={(event) => setType(event.target.value as typeof type)}
          >
            <option value="">All types</option>
            <option value="text">Text</option>
            <option value="image">Image</option>
          </select>
        </div>
      </div>
      {item ? (
        <div className="two-column">
          <aside className="glass panel">
            <div className="section-heading">
              <h2 className="section-title">Pending samples</h2>
              <span className="small muted">
                {rows.length} {rows.length === 1 ? "item" : "items"}
              </span>
            </div>
            {rows.map((row) => (
              <button
                key={row.id}
                type="button"
                className="review-item"
                aria-pressed={item.id === row.id}
                onClick={() => {
                  setSelected(row.id);
                }}
              >
                <span className="preview-badge">{row.id}</span>
                <h2>{row.title}</h2>
                <p>
                  {row.type === "text" ? "Text" : "Image"} submission ·{" "}
                  {displayDate(row.submittedAt)}
                </p>
              </button>
            ))}
          </aside>
          <section
            className="glass panel stack"
            aria-label="Selected review detail"
          >
            <SubmissionEvidence item={item} />
            <details>
              <summary className="text-link">Inspect sample severities</summary>
              <div style={{ marginTop: 20 }}>
                <SeverityIndicators severities={item.severities} />
              </div>
            </details>
            <div className="field">
              <label htmlFor="review-note">
                Review note <span className="muted small">(optional)</span>
              </label>
              <textarea
                id="review-note"
                className="textarea"
                value={note}
                maxLength={1000}
                onChange={(event) =>
                  setNotes((previous) => ({
                    ...previous,
                    [item.id]: event.target.value,
                  }))
                }
                placeholder="Record the context for this sample decision…"
              />
            </div>
            <div className="form-footer">
              <Button variant="danger" onClick={() => setDecision("blocked")}>
                Reject sample
              </Button>
              <Button onClick={() => setDecision("approved")}>
                Approve sample
              </Button>
            </div>
            <p className="small muted">
              Changes affect the sample workspace only. Nothing is published.
            </p>
          </section>
        </div>
      ) : (
        <section className="glass">
          <EmptyState
            title="No samples need review"
            description={
              search || type
                ? "Try another search or clear your filters."
                : "You’ve worked through the sample queue. Reset the preview to restore the original items."
            }
          >
            {(search || type) && (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch("");
                  setType("");
                }}
              >
                Clear filters
              </Button>
            )}
          </EmptyState>
        </section>
      )}
      <Dialog
        open={Boolean(decision)}
        onOpenChange={(open) => {
          if (!open) setDecision(null);
        }}
        title={
          decision === "approved"
            ? "Approve this sample?"
            : "Reject this sample?"
        }
        description="This temporary decision updates the sample queue, history and dashboard. It does not publish content."
      >
        <div className="form-footer">
          <Button variant="secondary" onClick={() => setDecision(null)}>
            Keep reviewing
          </Button>
          <Button
            variant={decision === "blocked" ? "danger" : "primary"}
            onClick={decide}
          >
            {decision === "approved"
              ? "Confirm sample approval"
              : "Confirm sample rejection"}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
