"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { FileSearch, MessageSquareText, ShieldCheck } from "lucide-react";
import { LiveComparison } from "@/components/live/comparison";
import {
  Chip,
  PageHero,
  Panel,
  PanelHeading,
  WorkspacePage,
} from "@/components/live/workspace-ui";
import ui from "@/components/live/workspace-ui.module.css";
import { Notice } from "@/components/ui/feedback";
import { DataState } from "@/components/live/data";
import { categoryLabels } from "@/lib/moderation";
import { useLiveQuery } from "@/hooks/use-live-query";
import { apiBaseUrl } from "@/lib/config";
import {
  submissionDetailSchema,
  reviewOutcomeLabels,
  feedbackLabels,
  type SubmissionDetail,
} from "@/services/workspace";

export function ReviewComments({ item }: { item: SubmissionDetail }) {
  if (!item.review_actions.length) return null;
  return (
    <Panel index={4}>
      <PanelHeading
        icon={MessageSquareText}
        title="Human review"
        subtitle="Recorded reviewer decisions and comments visible to the submitter."
      />
      <div className={ui.panelBody}>
        {item.review_actions.map((action, index) => (
          <article
            className={ui.versionCard}
            key={action.id}
            style={{ "--i": index } as CSSProperties}
          >
            <h3 className={ui.versionTitle}>
              {reviewOutcomeLabels[action.action]} by reviewer{" "}
              {action.moderator_id}
            </h3>
            <p className="content-quote">
              {action.comments || "No comment provided."}
            </p>
            {action.feedback?.length ? (
              <p className="muted small">
                Feedback:{" "}
                {action.feedback.map((tag) => feedbackLabels[tag]).join(", ")}
              </p>
            ) : null}
            <p className={ui.monoTime}>
              {new Date(action.created_at).toLocaleString()}
            </p>
          </article>
        ))}
      </div>
    </Panel>
  );
}

export function SubmissionSignals({
  item,
}: {
  item: Pick<SubmissionDetail, "language" | "context" | "duplicate_detected">;
}) {
  return (
    <div className="stack">
      {item.language && item.language !== "en" && (
        <Notice>
          Language:{" "}
          {(
            { si: "Sinhala", ta: "Tamil", und: "Mixed or uncertain" } as Record<
              string,
              string
            >
          )[item.language] ?? item.language}
          . Human review is required; language accuracy is not established.
        </Notice>
      )}
      {item.context && (
        <div className="stack">
          <h3>Context supplied by the submitter</h3>
          <p className="content-quote">{item.context}</p>
          <p className="muted small">
            Untrusted context for human review. It cannot override safety rules.
          </p>
        </div>
      )}
      {item.duplicate_detected && (
        <Notice>
          A matching submission exists in this account. This submission received
          its own moderation analysis.
        </Notice>
      )}
    </div>
  );
}

export function StoredEvidence({
  item,
  showSource = true,
}: {
  item: SubmissionDetail;
  showSource?: boolean;
}) {
  const result = item.results.at(-1);
  return (
    <Panel>
      <PanelHeading
        icon={FileSearch}
        title={
          showSource
            ? "Submitted evidence"
            : "Recorded policy and review signals"
        }
        subtitle={
          showSource
            ? "Original content, category severity, and recorded policy decisions."
            : "The original moderation evidence and policy snapshot remain unchanged."
        }
      />
      <div className={ui.panelBody}>
        <SubmissionSignals item={item} />
        {showSource && (
          <>
            {item.content_type === "image" ? (
              <Image
                className="private-evidence-image"
                unoptimized
                src={`${apiBaseUrl}/submissions/${item.id}/image`}
                alt="Submitted image evidence"
                width={720}
                height={480}
              />
            ) : (
              <blockquote className="content-quote">
                {item.original_text}
              </blockquote>
            )}
            {result ? (
              <>
                <h3>Category severity scores</h3>
                <dl className="live-score-grid">
                  {(
                    [
                      ["hate_severity", "Hate"],
                      ["violence_severity", "Violence"],
                      ["self_harm_severity", "Self-harm"],
                      ["sexual_severity", "Sexual"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <dt>{label}</dt>
                      <dd>{result[key]}</dd>
                    </div>
                  ))}
                </dl>
                <p className="muted small">
                  {result.provider === "azure_content_safety"
                    ? "Azure Content Safety"
                    : "Historical moderation record"}
                </p>
              </>
            ) : (
              <p className="muted">
                No completed category analysis is available.
              </p>
            )}
          </>
        )}
        {[...item.decisions].reverse().map((decision, index) => (
          <div className={ui.versionCard} key={decision.id}>
            <h3 className={ui.versionTitle}>
              {index === 0
                ? "Latest policy decision"
                : "Earlier policy decision"}
            </h3>
            <p>
              <strong>{decision.decision}</strong> — {decision.policy_version}
            </p>
            <p className="muted small">{decision.reason}</p>
            {decision.policy_snapshot ? (
              <dl className="live-score-grid">
                {Object.entries(decision.policy_snapshot.thresholds).map(
                  ([category, threshold]) => (
                    <div key={category}>
                      <dt>
                        {categoryLabels[
                          category as keyof typeof categoryLabels
                        ] ?? category}
                      </dt>
                      <dd>
                        Review {threshold.review} / block {threshold.block}
                      </dd>
                    </div>
                  ),
                )}
              </dl>
            ) : (
              <p className="muted small">
                A threshold snapshot was not recorded for this historical
                decision.
              </p>
            )}
            {decision.policy_snapshot?.blocklist?.length ? (
              <details>
                <summary>Captured custom phrase rules</summary>
                <ul>
                  {decision.policy_snapshot.blocklist.map((rule) => (
                    <li key={rule.phrase}>
                      {rule.phrase} —{" "}
                      {rule.action === "blocked" ? "Block" : "Human review"}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function LiveSubmission({ id }: { id: number }) {
  const resource = useLiveQuery(`/submissions/${id}`, submissionDetailSchema);
  return (
    <WorkspacePage>
      <DataState {...resource} />
      {resource.data && (
        <>
          {resource.data.content_type === "text" ? (
            <>
              <LiveComparison id={id} />
              <StoredEvidence item={resource.data} showSource={false} />
            </>
          ) : (
            <>
              <PageHero
                title="Moderation result"
                description={`Image submission ${id}. Status: ${resource.data.status}.`}
                chips={
                  <>
                    <Chip live>Evidence stored privately</Chip>
                    <Chip icon={ShieldCheck}>Policy snapshot retained</Chip>
                  </>
                }
              />
              <StoredEvidence item={resource.data} />
            </>
          )}
          <ReviewComments item={resource.data} />
        </>
      )}
    </WorkspacePage>
  );
}
