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
          <div className="result-meta" style={{ marginTop: 8 }}>
            <span>{item.id}</span>
            <span>
              {item.type === "text" ? "Text submission" : "Image submission"}
            </span>
            <time dateTime={item.submittedAt}>
              {displayDate(item.submittedAt)}
            </time>
          </div>
        </div>
        <OutcomeBadge outcome={item.outcome} />
      </div>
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
        <h3>Why this sample has this outcome</h3>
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
        <p className="small muted" style={{ marginTop: 6 }}>
          Illustrative labels, not Azure AI results.
        </p>
      </div>
      <SeverityIndicators severities={item.severities} />
    </section>
  );
}
