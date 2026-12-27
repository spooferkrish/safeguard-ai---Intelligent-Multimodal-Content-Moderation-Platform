"use client";

import {
  Check,
  FileText,
  FilePenLine,
  LoaderCircle,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { WorkspaceHero } from "./workspace-hero";
import page from "./workspace-page.module.css";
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
      {categories.map(([key, name]) => (
        <div key={key}>
          <div className="severity-heading">
            <span>{name}</span>
            <span className={`number ${styles.score}`}>
              <span
                key={scores[key]}
                className={styles.emoji}
                data-level={scores[key]}
                aria-hidden="true"
              >
                {severityLevels[scores[key]].emoji}
              </span>
              {severityLevels[scores[key]].label} · {scores[key]} / 6
            </span>
          </div>
          <div
            className="severity-track"
            role="meter"
            aria-label={`${label}: ${name}`}
            aria-valuemin={0}
            aria-valuemax={6}
            aria-valuenow={scores[key]}
            aria-valuetext={`${severityLevels[scores[key]].label}, score ${scores[key]} of 6`}
          >
            {[2, 4, 6].map((step) => (
              <span
                key={step}
                className={step <= scores[key] ? "is-filled" : ""}
              />
            ))}
          </div>
        </div>
      ))}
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
    <div className={page.workspace}>
      <WorkspaceHero
        art="text"
        title="Rewrite comparison"
        description={`Submission #${id} · Original text and rewrite results`}
      />
      <div className={styles.toolbar}>
        <Link className="button button-secondary" href="/live/moderation/text">
          <Plus size={16} aria-hidden="true" /> New text
        </Link>
        <Button
          variant="ghost"
          disabled={Boolean(busy)}
          onClick={() => void run("refresh")}
        >
          <RefreshCw size={16} aria-hidden="true" />
          Refresh status
        </Button>
      </div>
      <div className="stack" aria-busy={Boolean(busy)}>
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
          <>
            <div className={styles.columns} data-paired={validated}>
              <section
                className={`${page.surface} ${page.stack} ${styles.card}`}
                aria-labelledby="original-heading"
              >
                <div className={styles.heading}>
                  <h2 id="original-heading">
                    <FileText aria-hidden="true" /> Original content
                  </h2>
                  <span
                    className={`status-badge status-${view.submission_status}`}
                  >
                    {
                      {
                        approved: "Approved by policy",
                        review: "Human review",
                        blocked: "Blocked",
                        pending: "Pending",
                        processing: "Processing",
                        failed: "Analysis failed",
                      }[view.submission_status]
                    }
                  </span>
                </div>
                <blockquote className={styles.quote}>
                  {view.original_text ?? "This submission contains no text."}
                </blockquote>
                <h3>Original severity</h3>
                <LiveSeverities
                  scores={view.original_scores}
                  label="Original severity"
                />
              </section>
              <section
                className={`${validated ? page.surface : page.side} ${page.stack} ${styles.card}`}
                aria-labelledby="alternative-heading"
              >
                <div className={styles.heading}>
                  <h2 id="alternative-heading">
                    <FilePenLine aria-hidden="true" /> Suggested alternative
                  </h2>
                  {validated && (
                    <span className="status-badge status-approved">
                      Validation passed
                    </span>
                  )}
                </div>
                {validated && latest?.rewritten_text ? (
                  <>
                    <blockquote className={styles.quote}>
                      {latest.rewritten_text}
                    </blockquote>
                    <h3>Rewritten severity</h3>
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
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
