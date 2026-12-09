"use client";

import { Check, FileText, Image as ImageIcon, ShieldCheck } from "lucide-react";
import Image from "next/image";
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

const stages = [
  {
    title: "Start with context",
    text: "Text and images belong beside the decisions made about them.",
    icon: FileText,
    content: "A heated customer reply",
    detail: "I’m so angry I could break something. Please resolve this.",
  },
  {
    title: "See the evidence",
    text: "Four category severities make the reason for a sample decision visible.",
    icon: ShieldCheck,
    content: "Violence · Low",
    detail:
      "Sample evidence highlights the language that needs context. It is not a live AI analysis.",
  },
  {
    title: "Consider an alternative",
    text: "Compare the original with a clearly labelled sample suggestion.",
    icon: ImageIcon,
    content: "A calmer sample alternative",
    detail:
      "I’m very upset about this issue and would appreciate your help resolving it.",
  },
  {
    title: "Keep a human in the loop",
    text: "A rewrite is a suggestion. A person still owns the review decision.",
    icon: Check,
    content: "Ready for a closer look",
    detail:
      "Accepting a sample suggestion never approves or publishes the original.",
  },
];

export function WorkflowPreview() {
  const [selected, setSelected] = useState(0);
  const stage = stages[selected];
  const Icon = stage.icon;
  const screenshot = ["result", "result", "rewrite", "review"][selected];
  return (
    <div className="stack">
      <div className="workflow-stage">
        <div className="workflow-caption">
          <h2>{stage.title}</h2>
          <p>{stage.text}</p>
        </div>
        <div className="glass panel stack" data-ui>
          <span className="preview-badge">Sample workflow</span>
          <Image
            className="product-shot workflow-shot"
            src={`/preview/screens/${screenshot}.jpg`}
            alt={`SafeGuard preview: ${stage.title.toLowerCase()}`}
            width={1440}
            height={900}
            sizes="(max-width: 900px) 90vw, 50vw"
          />
          <div className="row">
            <Icon size={18} />
            <h3>{stage.content}</h3>
          </div>
          <p className="preview-content">{stage.detail}</p>
          <span className="small muted">
            Interactive illustration. No AI processing.
          </span>
        </div>
      </div>
      <div className="segmented" aria-label="Sample workflow stages">
        {["Content", "Evidence", "Alternative", "Human review"].map(
          (label, index) => (
            <button
              key={label}
              type="button"
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
            >
              {label}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
