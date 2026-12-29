"use client";

import {
  Check,
  FileText,
  FilePenLine,
  LoaderCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { Chip, PageHero, Panel, PanelHeading } from "./workspace-ui";
import ui from "./workspace-ui.module.css";
import styles from "./comparison.module.css";
import {
  decideRewrite,
  LiveApiError,
  liveMessage,
  readRewrite,
  requestRewrite,
  type RewriteView,
  type Scores,
} from "@/services/live-moderation";

const categories = [
  ["hate", "Hate"],
  ["violence", "Violence"],
  ["self-harm", "Self-harm"],
  ["sexual", "Sexual"],
] as const;
const severityLevels = {
  0: { label: "None", emoji: "😌" },
  2: { label: "Low", emoji: "🤔" },
  4: { label: "Medium", emoji: "😟" },
  6: { label: "High", emoji: "🚨" },
} as const;
const statusLabels = {
  approved: "Approved",
  review: "Human review",
  blocked: "Blocked",
  pending: "Pending",
  processing: "Processing",
  failed: "Analysis failed",
} as const;

function LiveSeverities({
  scores,
  label,
}: {
  scores: Scores | null;
  label: string;
}) {
  if (!scores) return <p className="muted">Category scores are unavailable.</p>;
  return (
    <div className="severity-list" aria-label={label}>
      {categories.map(([key, name]) => {
        const score = scores[key];
        const level = score >= 6 ? 6 : score >= 4 ? 4 : score > 0 ? 2 : 0;
        return (
          <div key={key}>
            <div className="severity-heading">
              <span>{name}</span>
              <span className={`number ${styles.score}`}>
                <span
                  key={scores[key]}
                  className={styles.emoji}
                  data-level={level}
                  aria-hidden="true"
                >
                  {severityLevels[level].emoji}
                </span>
                {severityLevels[level].label} · Score {score}
              </span>
            </div>
            <div
              className="severity-track"
              role="meter"
              aria-label={`${label}: ${name}`}
              aria-valuemin={0}
              aria-valuemax={7}
              aria-valuenow={score}
              aria-valuetext={`${severityLevels[level].label}, Azure severity score ${score}`}
            >
              {[1, 2, 3, 4, 5, 6, 7].map((step) => (
                <span key={step} className={step <= score ? "is-filled" : ""} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function LiveComparison({ id }: { id: number }) {
  const [view, setView] = useState<RewriteView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>("loading");
  const controller = useRef<AbortController | null>(null);
  const requestKey = useRef<string | null>(null);
  const working = useRef(false);

  useEffect(() => {
    const current = new AbortController();
    controller.current = current;
    void readRewrite(id, current.signal)
      .then((result) => {
        if (!current.signal.aborted) setView(result);
      })
      .catch((failure: unknown) => {
        if (!current.signal.aborted)
          setError(
            failure instanceof LiveApiError
              ? failure.message
              : liveMessage("request_failed"),
          );
      })
      .finally(() => {
        if (!current.signal.aborted) setBusy(null);
      });
    return () => controller.current?.abort();
  }, [id]);

  async function run(action: "refresh" | "request" | "accept" | "reject") {
    if (working.current) return;
    working.current = true;
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setBusy(action);
    setError(null);
    try {
      let result: RewriteView;
      if (action === "request") {
        requestKey.current ??= crypto.randomUUID();
        result = await requestRewrite(id, requestKey.current, current.signal);
        requestKey.current = null;
      } else if ((action === "accept" || action === "reject") && view?.latest) {
        result = await decideRewrite(
          id,
          view.latest.id,
          action,
          current.signal,
        );
      } else result = await readRewrite(id, current.signal);
      if (!current.signal.aborted) setView(result);
    } catch (failure) {
      if (!current.signal.aborted) {
        if (failure instanceof LiveApiError && failure.status)
          requestKey.current = null;
        setError(
          failure instanceof LiveApiError
            ? failure.message
            : liveMessage("request_failed"),
        );
        // A failed browser request may already have committed an attempt on the server.
        try {
          const saved = await readRewrite(id, current.signal);
          if (!current.signal.aborted) setView(saved);
        } catch {
          /* Keep the last known comparison and the original error. */
        }
      }
    } finally {
      working.current = false;
      if (!current.signal.aborted) setBusy(null);
    }
  }

  const latest = view?.latest;
  const validated = latest?.validation_passed === true;
  const canDecide =
    view?.can_decide === true &&
    validated &&
    latest?.rewrite_status === "validated";
  return (
    <>
      <PageHero
        title="Rewrite comparison"
        description={`Submission #${id} · Original text and rewrite results`}
        chips={
          <>
            <Chip icon={FileText}>Original text preserved</Chip>
            <Chip icon={ShieldCheck}>Rewrite validation checked</Chip>
          </>
        }
      >
        <Link className="button button-secondary" href="/live/moderation/text">
          <Plus size={16} aria-hidden="true" /> New text
        </Link>
        <Button
          variant="secondary"
          disabled={Boolean(busy)}
          onClick={() => void run("refresh")}
        >
          <RefreshCw size={16} aria-hidden="true" />
          Refresh status
        </Button>
      </PageHero>
      <div className={ui.bodyStack} aria-busy={Boolean(busy)}>
        {error && <Notice error>{error}</Notice>}
        {busy && (
          <Notice live>
            <span className="row">
              <LoaderCircle size={16} className="spin" aria-hidden="true" />
              {busy === "request"
                ? "Checking intent, preparing an alternative, and validating it with Azure Content Safety…"
                : busy === "loading" || busy === "refresh"
                  ? "Loading saved analysis…"
                  : "Saving your decision…"}
            </span>
          </Notice>
        )}
        {view && (
          <div className={styles.columns} data-paired={validated}>
            <Panel index={0} className={styles.card}>
              <PanelHeading
                icon={FileText}
                title="Original content"
                subtitle="Saved source text and original severity."
                aside={
                  <span
                    className={`status-badge status-${view.submission_status}`}
                  >
                    {statusLabels[view.submission_status]}
                  </span>
                }
              />
              <div className={ui.panelBody}>
                <blockquote className={styles.quote}>
                  {view.original_text ?? "This submission contains no text."}
                </blockquote>
                {view.submission_status === "review" &&
                  view.eligibility_reason === "sexual_violence_threat" && (
                    <p>
                      Possible explicit threat of sexual violence. Human review
                      required.
                    </p>
                  )}
                <h3>Original Azure severity</h3>
                <LiveSeverities
                  scores={view.original_scores}
                  label="Original severity"
                />
              </div>
            </Panel>
            <Panel index={1} className={styles.card}>
              <PanelHeading
                icon={FilePenLine}
                title="Suggested alternative"
                subtitle="Safer rewrite, re-checked before it can be accepted."
                aside={
                  validated ? (
                    <span className="status-badge status-approved">
                      Validation passed
                    </span>
                  ) : undefined
                }
              />
              <div className={ui.panelBody}>
                {validated && latest?.rewritten_text ? (
                  <>
                    <blockquote className={styles.quote}>
                      {latest.rewritten_text}
                    </blockquote>
                    <h3>Rewritten Azure severity</h3>
                    <LiveSeverities
                      scores={latest.rewritten_scores}
                      label="Rewritten severity"
                    />
                    <p className="muted small">
                      Each category is unchanged or lower, at least one
                      improved, and the policy approved the alternative.
                    </p>
                  </>
                ) : (
                  <p className={styles.explanation} aria-live="polite">
                    {latest
                      ? liveMessage(latest.code)
                      : view.eligibility_reason === "already_safe"
                        ? "No rewrite needed. The original text has no flagged categories."
                        : view.eligibility_reason
                          ? liveMessage(view.eligibility_reason)
                          : "Request a rewrite to compare the validated suggestion with your original text."}
                  </p>
                )}
                {validated && latest && (
                  <Notice live>{liveMessage(latest.code)}</Notice>
                )}
                {latest &&
                  view.eligibility_reason &&
                  view.eligibility_reason !== latest.code && (
                    <Notice>{liveMessage(view.eligibility_reason)}</Notice>
                  )}
                {!view.configured && (
                  <Notice>{liveMessage("openai_not_configured")}</Notice>
                )}
                {canDecide && (
                  <div className="row wrap">
                    <Button
                      disabled={Boolean(busy)}
                      onClick={() => void run("accept")}
                    >
                      <Check size={16} aria-hidden="true" />
                      Accept suggestion
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={Boolean(busy)}
                      onClick={() => void run("reject")}
                    >
                      <X size={16} aria-hidden="true" />
                      Reject suggestion
                    </Button>
                  </div>
                )}
                <div className={styles.actions}>
                  <Button
                    disabled={
                      Boolean(busy) ||
                      !view.eligible ||
                      !view.configured ||
                      !view.can_request
                    }
                    onClick={() => void run("request")}
                  >
                    {latest
                      ? "Request another suggestion"
                      : "Suggest a safer alternative"}
                  </Button>
                  <p>
                    {view.attempts_remaining} of 3 rewrite attempts remaining.
                  </p>
                </div>
                <details className={styles.checks}>
                  <summary>Rewrite checks</summary>
                  <p>
                    Prompt Shields{" "}
                    {view.prompt_shields_enabled
                      ? "enabled. Requests are withheld if screening fails."
                      : "disabled for this resource."}
                  </p>
                  <p>
                    Scores measure severity. Accepting a suggestion records your
                    choice and leaves the original decision in place.
                  </p>
                </details>
              </div>
            </Panel>
          </div>
        )}
      </div>
    </>
  );
}
