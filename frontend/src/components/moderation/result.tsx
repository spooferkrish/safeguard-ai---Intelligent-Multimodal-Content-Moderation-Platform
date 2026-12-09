"use client";

import { History, SplitSquareHorizontal } from "lucide-react";
import Link from "next/link";

import {
  OutcomeBadge,
  SeverityIndicators,
} from "@/components/moderation/evidence";
import {
  SeverityPanel,
  SubmissionEvidence,
} from "@/components/moderation/submission-evidence";
import { useWorkspace } from "@/components/preview/provider";
import { Button } from "@/components/ui/button";
import { EmptyState, Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";

export function ModerationResult({ id }: { id: string }) {
  const { workspace } = useWorkspace();
  const item = workspace.submissions.find((item) => item.id === id);
  if (!item) return <MissingSubmission />;
  return (
    <>
      <PageHeading title="Moderation result">
        <Link className="button button-secondary" href="/history">
          <History size={16} aria-hidden="true" /> Back to history
        </Link>
      </PageHeading>
      <div className="two-column canvas-columns result-work">
        <section className="glass panel">
          <SubmissionEvidence item={item} />
        </section>
        <aside className="stack">
          <SeverityPanel item={item} />
          <section className="glass panel stack">
            <h2 className="section-title">The next step</h2>
            {item.rewrite ? (
              <>
                <p className="muted">
                  A sample alternative is available for comparison. Accepting it
                  does not approve or publish the original.
                </p>
                <Link
                  className="button button-primary"
                  href={`/submissions/${item.id}/rewrite`}
                >
                  <SplitSquareHorizontal size={16} aria-hidden="true" /> Compare
                  sample rewrite
                </Link>
              </>
            ) : (
              <p className="muted">
                This sample has no rewrite suggestion. Keep the original context
                and use human judgment.
              </p>
            )}
            {item.outcome === "review" && (
              <Link className="text-link" href="/review-queue">
                Open human review queue
              </Link>
            )}
          </section>
          <Notice>
            Sample result only. No content has been analyzed, approved for
            publication, or sent to Azure.
          </Notice>
        </aside>
      </div>
    </>
  );
}

export function RewriteComparison({ id }: { id: string }) {
  const { workspace, act } = useWorkspace();
  const item = workspace.submissions.find((item) => item.id === id);
  if (!item) return <MissingSubmission />;
  if (!item.rewrite)
    return (
      <EmptyState
        title="Rewrite unavailable"
        description="This sample has no eligible alternative. Review the original evidence and its context."
      >
        <Link
          className="button button-secondary"
          href={`/submissions/${item.id}`}
        >
          Back to result
        </Link>
      </EmptyState>
    );
  return (
    <>
      <PageHeading
        title="Rewrite comparison"
        description="Compare a sample alternative. No text was generated in this preview."
      >
        <Link
          href={`/submissions/${item.id}`}
          className="button button-secondary"
        >
          Back to result
        </Link>
      </PageHeading>
      <div className="stack">
        <div className="equal-columns comparison-grid">
          <section className="glass panel stack">
            <div className="section-heading">
              <h2 className="section-title">Original sample</h2>
              <OutcomeBadge outcome={item.outcome} />
            </div>
            <blockquote className="content-quote comparison-text">
              {item.content}
            </blockquote>
            <div>
              <h3 style={{ marginBottom: 16 }}>Original severity</h3>
              <SeverityIndicators severities={item.severities} />
            </div>
          </section>
          <section className="glass panel stack">
            <div className="section-heading">
              <h2 className="section-title">Sample alternative</h2>
              <span className="preview-badge">Not AI generated</span>
            </div>
            <blockquote className="content-quote comparison-text">
              {item.rewrite.text}
            </blockquote>
            <div>
              <h3 style={{ marginBottom: 16 }}>
                Illustrative alternative severity
              </h3>
              <SeverityIndicators severities={item.rewrite.severities} />
            </div>
          </section>
        </div>
        <section className="glass panel">
          <div className="section-heading">
            <div>
              <h2 className="section-title">
                A suggestion, with a person in control
              </h2>
              <p className="muted">
                Acceptance keeps the original moderation decision unchanged.
                Nothing is published.
              </p>
            </div>
            <Button
              disabled={item.rewrite.accepted}
              onClick={() =>
                act(
                  { type: "accept-rewrite", id: item.id },
                  "Sample suggestion accepted. The original decision is unchanged; nothing was published.",
                )
              }
            >
              {item.rewrite.accepted
                ? "Sample suggestion accepted"
                : "Accept sample suggestion"}
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}

function MissingSubmission() {
  return (
    <EmptyState
      title="Submission not found"
      description="That identifier is not part of the sample workspace."
    >
      <Link className="button button-secondary" href="/history">
        Browse sample history
      </Link>
    </EmptyState>
  );
}
