"use client";

import Image from "next/image";
import { LiveComparison } from "@/components/live/comparison";
import { Notice } from "@/components/ui/feedback";
import { DataState } from "@/components/live/data";
import { PageHeading } from "@/components/workspace/page-heading";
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
    <section className="glass panel stack">
      <h2 className="section-title">Human review</h2>
      {item.review_actions.map((action) => (
        <div className="stack" key={action.id}>
          <h3>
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
          <p className="muted small">
            {new Date(action.created_at).toLocaleString()}
          </p>
        </div>
      ))}
    </section>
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
    <section className="glass panel stack">
      <h2 className="section-title">
        {showSource
          ? "Submitted evidence"
          : "Recorded policy and review signals"}
      </h2>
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
              <h3>Category severity</h3>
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
                    <dd>
                      {result[key]} /{" "}
                      {result.provider === "azure_content_safety" ? 6 : 7}
                    </dd>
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
      {item.decisions.map((decision) => (
        <div key={decision.id} className="stack policy-evidence">
          <h3>Recorded policy decision</h3>
          <p>
            <strong>{decision.decision}</strong> — {decision.policy_version}
          </p>
          <p className="muted">{decision.reason}</p>
          {decision.policy_snapshot ? (
            <dl className="live-score-grid">
              {Object.entries(decision.policy_snapshot.thresholds).map(
                ([category, threshold]) => (
                  <div key={category}>
                    <dt>{category}</dt>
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
    </section>
  );
}

export function LiveSubmission({ id }: { id: number }) {
  const resource = useLiveQuery(`/submissions/${id}`, submissionDetailSchema);
  return (
    <div className="stack">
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
              <PageHeading
                title="Moderation result"
                description={`Image submission ${id}. Status: ${resource.data.status}.`}
              />
              <StoredEvidence item={resource.data} />
            </>
          )}
          <ReviewComments item={resource.data} />
        </>
      )}
    </div>
  );
}
