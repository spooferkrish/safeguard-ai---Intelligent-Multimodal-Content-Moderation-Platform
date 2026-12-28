"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ClipboardCheck, Gavel, ShieldCheck, Sparkles } from "lucide-react";
import { DataState } from "@/components/live/data";
import { ReviewAudits } from "@/components/live/review-audits";
import { ReviewComments, StoredEvidence } from "@/components/live/submission";
import {
  Chip,
  PageHero,
  Panel,
  PanelHeading,
  WorkspacePage,
} from "@/components/live/workspace-ui";
import ui from "@/components/live/workspace-ui.module.css";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { useLiveQuery } from "@/hooks/use-live-query";
import { LiveApiError, requestLive } from "@/services/live-moderation";
import {
  feedbackLabels,
  reviewOutcomeLabels,
  statusLabels,
} from "@/services/workspace";
import {
  actionLabels,
  reviewDecisionSchema,
  reviewDetailSchema,
  stageLabels,
  type ReviewAction,
} from "@/services/reviews";

export function LiveReview({ id }: { id: number }) {
  const resource = useLiveQuery(`/reviews/${id}`, reviewDetailSchema);
  const [comments, setComments] = useState("");
  const [feedback, setFeedback] = useState<(keyof typeof feedbackLabels)[]>([]);
  const [commentError, setCommentError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const controller = useRef<AbortController | null>(null);
  const working = useRef(false);
  useEffect(() => () => controller.current?.abort(), [id]);
  const item = resource.data;
  async function decide(action: ReviewAction) {
    if (working.current || !item) return;
    const body = reviewDecisionSchema.safeParse({
      action,
      comments: comments.trim() || null,
      expected_review_action_id: item.workflow.latest_review_action_id,
      feedback,
    });
    if (!body.success) {
      setCommentError(
        body.error.issues[0]?.message ?? "Check your review comment.",
      );
      return;
    }
    working.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    setCommentError("");
    const current = new AbortController();
    controller.current = current;
    try {
      await requestLive(`/reviews/${id}/decision`, reviewDetailSchema, {
        body: body.data,
        signal: current.signal,
      });
      if (!current.signal.aborted) {
        setComments("");
        setFeedback([]);
        setMessage(
          `${reviewOutcomeLabels[action]}. ${action === "escalate" || action === "request_review" ? "The submission remains in the review queue." : "Original AI evidence is unchanged."}`,
        );
        resource.reload();
      }
    } catch (failure) {
      if (!current.signal.aborted) {
        setError(
          failure instanceof LiveApiError && failure.status === 409
            ? "Another review changed this submission. Its evidence and available actions have been refreshed."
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
    <WorkspacePage>
      <PageHero
        title="Review submission"
        description={`Inspect submission ${id} before recording a human decision.`}
        chips={
          <>
            <Chip live>Evidence preserved</Chip>
            <Chip icon={ClipboardCheck}>Human decisions audited</Chip>
            <Chip icon={ShieldCheck}>Policy snapshot retained</Chip>
          </>
        }
      >
        <Button variant="secondary" disabled={busy} onClick={resource.reload}>
          Refresh evidence
        </Button>
        <Link className="button button-secondary" href="/live/reviews">
          Back to review queue
        </Link>
      </PageHero>
      <div className={ui.bodyStack}>
        <DataState {...resource} />
        {error && <Notice error>{error}</Notice>}
        {message && <Notice live>{message}</Notice>}
        {item && (
          <>
            <div className={`glass ${ui.infoBar}`}>
              <span>
                Submitted by <strong>{item.submitter.username}</strong> (User{" "}
                {item.submitter.id})
              </span>
              <span
                className={`priority-badge priority-${item.workflow.priority}`}
              >
                {item.workflow.priority} priority
              </span>
              <span>{stageLabels[item.workflow.stage]}</span>
              <span className={`status-badge status-${item.status}`}>
                {statusLabels[item.status]}
              </span>
            </div>
            <div className="two-column canvas-columns">
              <StoredEvidence item={item} />
              <Panel index={1}>
                <PanelHeading
                  icon={Gavel}
                  title="Your decision"
                  subtitle="Record the reviewer outcome and any visible feedback."
                />
                <div className={ui.panelBody}>
                  {item.workflow.restriction_reason && (
                    <Notice>{item.workflow.restriction_reason}</Notice>
                  )}
                  {item.workflow.allowed_actions.length > 0 && (
                    <>
                      <label className="field" htmlFor="review-comments">
                        Review comments
                        <textarea
                          id="review-comments"
                          className="textarea"
                          rows={6}
                          readOnly={busy}
                          value={comments}
                          onChange={(event) => {
                            setComments(event.target.value);
                            setCommentError("");
                          }}
                          aria-invalid={Boolean(commentError)}
                          aria-describedby={`review-comment-visibility${commentError ? " review-comment-error" : ""}`}
                        />
                      </label>
                      <p className="muted small" id="review-comment-visibility">
                        Comments are required for rejection and handoffs,
                        optional for approval, and visible to the submitter and
                        authorized staff. Up to 5,000 characters.
                      </p>
                      {commentError && (
                        <p
                          className="field-error"
                          role="alert"
                          id="review-comment-error"
                        >
                          {commentError}
                        </p>
                      )}
                      <fieldset className={ui.formSection} disabled={busy}>
                        <legend className={ui.formSectionTitle}>
                          Moderation feedback (optional)
                        </legend>
                        <p className={ui.sectionHint}>
                          Feedback is visible to the submitter and authorized
                          staff. It records your assessment without changing
                          policies or training a model.
                        </p>
                        {(
                          Object.keys(
                            feedbackLabels,
                          ) as (keyof typeof feedbackLabels)[]
                        ).map((tag) => (
                          <label className="row" key={tag}>
                            <input
                              type="checkbox"
                              checked={feedback.includes(tag)}
                              onChange={(event) =>
                                setFeedback((current) =>
                                  event.target.checked
                                    ? [...current, tag]
                                    : current.filter((value) => value !== tag),
                                )
                              }
                            />
                            {feedbackLabels[tag]}
                          </label>
                        ))}
                      </fieldset>
                      <div className="review-actions">
                        {item.workflow.allowed_actions.map((action) => (
                          <Button
                            key={action}
                            variant={
                              action === "reject"
                                ? "danger"
                                : action === "approve"
                                  ? "primary"
                                  : "secondary"
                            }
                            disabled={busy}
                            onClick={() => void decide(action)}
                          >
                            {actionLabels[action]}
                          </Button>
                        ))}
                      </div>
                    </>
                  )}
                  {busy && (
                    <Notice live>
                      Saving the review and its audit record...
                    </Notice>
                  )}
                  {item.status !== "review" && (
                    <p className="muted">
                      Original analysis and policy decisions are preserved
                      below.
                    </p>
                  )}
                </div>
              </Panel>
            </div>
            <Panel index={2}>
              <PanelHeading
                icon={Sparkles}
                title="AI rewrites"
                subtitle="Read-only alternatives. A rewrite never approves the original submission."
              />
              <div className={ui.panelBody}>
                {item.rewrites.length ? (
                  item.rewrites.map((rewrite, index) => (
                    <article
                      className={ui.versionCard}
                      key={rewrite.id}
                      style={{ "--i": index } as CSSProperties}
                    >
                      <h3 className={ui.versionTitle}>
                        Attempt {rewrite.id}:{" "}
                        {rewrite.rewrite_status.replaceAll("_", " ")}
                      </h3>
                      {rewrite.rewritten_text !== null ? (
                        <blockquote className="content-quote">
                          {rewrite.rewritten_text}
                        </blockquote>
                      ) : (
                        <p className="muted">
                          Candidate withheld. No validated text is available.
                        </p>
                      )}
                    </article>
                  ))
                ) : (
                  <p className="muted">No rewrite has been requested.</p>
                )}
              </div>
            </Panel>
            <ReviewComments item={item} />
            <ReviewAudits
              key={`${id}-${item.workflow.latest_review_action_id}`}
              id={id}
            />
          </>
        )}
      </div>
    </WorkspacePage>
  );
}
