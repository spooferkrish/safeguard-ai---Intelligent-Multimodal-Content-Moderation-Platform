"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DataState } from "@/components/live/data";
import { ReviewComments, StoredEvidence } from "@/components/live/submission";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import { useLiveQuery } from "@/hooks/use-live-query";
import { LiveApiError, requestLive } from "@/services/live-moderation";
import {
  submissionDetailSchema,
  type SubmissionDetail,
  statusLabels,
} from "@/services/workspace";

export function LiveReview({ id }: { id: number }) {
  const resource = useLiveQuery(`/reviews/${id}`, submissionDetailSchema);
  const [decided, setDecided] = useState<SubmissionDetail | null>(null);
  const [comments, setComments] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const working = useRef(false);
  useEffect(() => () => controller.current?.abort(), [id]);
  const item = decided?.id === id ? decided : resource.data;
  async function decide(action: "approve" | "reject") {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError("");
    const current = new AbortController();
    controller.current = current;
    try {
      const result = await requestLive(
        `/reviews/${id}/decision`,
        submissionDetailSchema,
        {
          body: { action, comments: comments.trim() || null },
          signal: current.signal,
        },
      );
      if (!current.signal.aborted) setDecided(result);
    } catch (failure) {
      if (!current.signal.aborted) {
        setError(
          failure instanceof LiveApiError && failure.status === 409
            ? "Another review already changed this submission. Its status has been refreshed."
            : failure instanceof Error
              ? failure.message
              : "Could not save the review.",
        );
        resource.reload();
      }
    } finally {
      working.current = false;
      if (!current.signal.aborted) setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        title="Review submission"
        description={`Inspect submission ${id} before recording a human decision.`}
      >
        <Link className="button button-secondary" href="/live/reviews">
          Back to review queue
        </Link>
      </PageHeading>
      <div className="stack">
        <DataState {...resource} />
        {error && <Notice error>{error}</Notice>}
        {item && (
          <>
            <div className="two-column canvas-columns">
              <StoredEvidence item={item} />
              <section className="glass panel stack">
                <h2 className="section-title">Your decision</h2>
                <span className={`status-badge status-${item.status}`}>
                  {statusLabels[item.status]}
                </span>
                {item.status === "review" ? (
                  <>
                    <label className="field" htmlFor="review-comments">
                      Review comments
                      <textarea
                        id="review-comments"
                        className="textarea"
                        maxLength={5000}
                        rows={6}
                        readOnly={busy}
                        value={comments}
                        onChange={(event) => setComments(event.target.value)}
                        aria-describedby="review-comment-visibility"
                      />
                    </label>
                    <p className="muted small" id="review-comment-visibility">
                      Comments are visible to the submitter and authorized
                      staff.
                    </p>
                    <div className="row wrap">
                      <Button
                        disabled={busy}
                        onClick={() => void decide("approve")}
                      >
                        Approve submission
                      </Button>
                      <Button
                        variant="danger"
                        disabled={busy}
                        onClick={() => void decide("reject")}
                      >
                        Reject submission
                      </Button>
                    </div>
                    {busy && (
                      <Notice live>
                        Saving the review and its audit record…
                      </Notice>
                    )}
                  </>
                ) : (
                  <Notice live>
                    This submission is no longer awaiting a decision. Its
                    original Azure evidence is preserved.
                  </Notice>
                )}
              </section>
            </div>
            <ReviewComments item={item} />
          </>
        )}
      </div>
    </>
  );
}
