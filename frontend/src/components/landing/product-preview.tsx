"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import {
  OutcomeBadge,
  SeverityIndicators,
} from "@/components/moderation/evidence";
import {
  PreviewBoundary,
  PreviewProvider,
  useWorkspace,
} from "@/components/preview/provider";

function PreviewContent() {
  const { workspace } = useWorkspace();
  const [selected, setSelected] = useState("SG-1002");
  const item =
    workspace.submissions.find((item) => item.id === selected) ??
    workspace.submissions[0];
  if (!item) return <p>No sample scenarios are available.</p>;
  return (
    <div className="stack" data-ui>
      <div className="preview-toolbar">
        <span className="row">
          <ShieldCheck size={18} />
          <strong>Content review</strong>
        </span>
        <span className="preview-badge">Sample result</span>
      </div>
      <div className="field">
        <label htmlFor="hero-scenario">Choose a sample scenario</label>
        <select
          id="hero-scenario"
          className="select"
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          {workspace.submissions
            .filter((item) =>
              ["SG-1001", "SG-1002", "SG-1003"].includes(item.id),
            )
            .map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
        </select>
      </div>
      <p className="preview-content">{item.content}</p>
      <div className="preview-outcome">
        <span className="muted">Illustrative outcome</span>
        <OutcomeBadge outcome={item.outcome} />
      </div>
      <SeverityIndicators severities={item.severities} />
      <div className="preview-toolbar">
        <span className="small muted">No content is analyzed.</span>
        <Link className="text-link" href={`/submissions/${item.id}`}>
          Explore this result
        </Link>
      </div>
    </div>
  );
}

export function ProductPreview() {
  return (
    <div className="hero-preview glass">
      <PreviewProvider>
        <PreviewBoundary>
          <PreviewContent />
        </PreviewBoundary>
      </PreviewProvider>
    </div>
  );
}
