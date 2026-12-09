import NextImage from "next/image";

import {
  OutcomeBadge,
  SeverityIndicators,
} from "@/components/moderation/evidence";
import type { Submission } from "@/lib/preview/schema";
import { displayDate } from "@/lib/preview/selectors";

export function SubmissionEvidence({ item }: { item: Submission }) {
  return (
    <div className="stack">
      <div className="section-heading">
        <div>
          <h2 className="section-title">{item.title}</h2>
        </div>
        <OutcomeBadge outcome={item.outcome} />
      </div>
      <dl className="evidence-meta">
        <div>
          <dt>Submission</dt>
          <dd>{item.id}</dd>
        </div>
        <div>
          <dt>Type</dt>
          <dd>{item.type === "text" ? "Text" : "Image"}</dd>
        </div>
        <div>
          <dt>Submitted</dt>
          <dd>
            <time dateTime={item.submittedAt}>
              {displayDate(item.submittedAt)}, {item.submittedAt.slice(11, 16)}{" "}
              UTC
            </time>
          </dd>
        </div>
      </dl>
      {item.type === "image" && item.image ? (
        <NextImage
          className="result-image"
          src={item.image}
          width={1440}
          height={900}
          alt={`Sample image for ${item.title}`}
        />
      ) : (
        <blockquote className="content-quote">{item.content}</blockquote>
      )}
      <div>
        <h3>Explanation</h3>
        <p className="muted" style={{ marginTop: 8 }}>
          {item.explanation}
        </p>
      </div>
      {item.reviewNote && (
        <div className="notice">
          <strong>Preview review note</strong>
          <p>{item.reviewNote}</p>
        </div>
      )}
    </div>
  );
}

export function SeverityPanel({ item }: { item: Submission }) {
  return (
    <section className="glass panel stack">
      <div>
        <h2 className="section-title">Category severity</h2>
      </div>
      <SeverityIndicators severities={item.severities} />
      <p className="small muted">
        Illustrative category labels from the sample workspace. Severity is a
        stored label, not a confidence score.
      </p>
    </section>
  );
}
