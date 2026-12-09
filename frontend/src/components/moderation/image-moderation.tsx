"use client";

import { ImageUp } from "lucide-react";
import NextImage from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";

import { OutcomeBadge } from "@/components/moderation/evidence";
import { useWorkspace } from "@/components/preview/provider";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import { useLocalImage } from "@/hooks/use-local-image";

export function ImageModeration() {
  const { workspace } = useWorkspace();
  const { image, progress, reading, error, prepare, clear } = useLocalImage();
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const scenarios = workspace.submissions
    .filter((item) => item.type === "image")
    .slice(0, 2);
  function remove() {
    clear();
    if (input.current) input.current.value = "";
  }
  return (
    <>
      <PageHeading
        title="Image moderation"
        description="Prepare an image locally and explore the sample review experience."
      />
      <div className="two-column">
        <section className="glass panel stack">
          <div className="section-heading">
            <h2 className="section-title">Prepare an image</h2>
            <span className="preview-badge">
              {image ? "Prepared locally" : "No upload"}
            </span>
          </div>
          <div
            className={`drop-zone ${dragging ? "is-dragging" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              const file = event.dataTransfer.files[0];
              if (file) prepare(file);
            }}
          >
            <ImageUp size={30} aria-hidden="true" />
            <h3>Drop an image here</h3>
            <p className="muted">PNG or JPEG, up to 5 MiB.</p>
            <input
              id="image-file"
              ref={input}
              type="file"
              accept="image/png,image/jpeg"
              className="file-input"
              tabIndex={-1}
              aria-label="Choose image file"
              aria-describedby="image-privacy"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) prepare(file);
              }}
            />
            <Button variant="secondary" onClick={() => input.current?.click()}>
              Choose an image
            </Button>
          </div>
          <p id="image-privacy" className="small muted">
            Files are read locally. Nothing is uploaded, stored, or analyzed.
          </p>
          {reading && (
            <div className="stack-sm" role="status">
              <span>Reading image locally… {progress}%</span>
              <progress
                className="progress-track"
                value={progress}
                max={100}
                aria-label="Local image preparation progress"
              />
            </div>
          )}
          {error && <Notice error>{error}</Notice>}
          {image && (
            <div className="stack">
              <NextImage
                src={image.dataUrl}
                width={image.width}
                height={image.height}
                alt={`Local preview of ${image.name}`}
                className="image-preview"
                unoptimized
              />
              <div className="form-footer">
                <div>
                  <p>{image.name}</p>
                  <p className="small muted">
                    {(image.size / 1024).toFixed(1)} KiB · {image.width} ×{" "}
                    {image.height} pixels
                  </p>
                </div>
                <Button variant="secondary" onClick={remove}>
                  Remove image
                </Button>
              </div>
              <Notice live>
                Image prepared locally. Live upload and AI moderation are not
                connected.
              </Notice>
            </div>
          )}
        </section>
        <aside className="glass panel stack">
          <div>
            <h2 className="section-title">Explore sample image results</h2>
            <p className="muted" style={{ marginTop: 8 }}>
              These use an owned SafeGuard screenshot and illustrative metadata,
              independently of your selected file.
            </p>
          </div>
          <NextImage
            src="/preview/sample-workspace.jpg"
            width={1440}
            height={900}
            className="result-image"
            alt="Sample SafeGuard service status screenshot"
          />
          <div className="stack-sm">
            {scenarios.map((item) => (
              <Link
                key={item.id}
                className="scenario-option"
                href={`/submissions/${item.id}`}
              >
                <span>{item.title}</span>
                <OutcomeBadge outcome={item.outcome} />
              </Link>
            ))}
          </div>
          <Notice>
            No result is assigned to your selected image. Sample severities are
            not an AI assessment.
          </Notice>
        </aside>
      </div>
    </>
  );
}
