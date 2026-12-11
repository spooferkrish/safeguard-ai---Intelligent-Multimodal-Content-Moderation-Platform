"use client";

import Image from "next/image";
import { LiveComparison } from "@/components/live/comparison";
import { DataState } from "@/components/live/data";
import { PageHeading } from "@/components/workspace/page-heading";
import { useLiveQuery } from "@/hooks/use-live-query";
import { apiBaseUrl } from "@/lib/config";
import {
  submissionDetailSchema,
  reviewOutcomeLabels,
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
          <p className="muted small">
            {new Date(action.created_at).toLocaleString()}
          </p>
        </div>
      ))}
    </section>
  );
}

export function StoredEvidence({ item }: { item: SubmissionDetail }) {
  const result = item.results.at(-1);
  return (
    <section className="glass panel stack">
      <h2 className="section-title">Submitted evidence</h2>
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
        <blockquote className="content-quote">{item.original_text}</blockquote>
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
        <p className="muted">No completed category analysis is available.</p>
      )}
      {item.decisions.map((decision) => (
        <div key={decision.id} className="stack policy-evidence">
          <h3>Recorded policy decision</h3>
          <p>
            <strong>{decision.decision}</strong> ? {decision.policy_version}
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
            <LiveComparison id={id} />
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
