"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { WorkspaceHero } from "./workspace-hero";
import styles from "./workspace-page.module.css";
import { ImagePlus, ScanLine, Upload, LoaderCircle } from "lucide-react";
import { requestLive } from "@/services/live-moderation";
import { submissionDetailSchema } from "@/services/workspace";

export function LiveImageModeration() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const working = useRef(false);
  useEffect(() => () => controller.current?.abort(), []);
  return (
    <div className={styles.workspace}>
      <WorkspaceHero
        art="image"
        title="Live image moderation"
        description="Upload an image to check it for harmful content."
      />
      <div className={styles.layout}>
        <form
          className={`${styles.surface} ${styles.stack}`}
          aria-busy={busy}
          onSubmit={async (event) => {
            event.preventDefault();
            if (working.current) return;
            if (
              !file ||
              !["image/png", "image/jpeg"].includes(file.type) ||
              file.size > 4_000_000 ||
              file.size === 0
            ) {
              setError(
                "Choose a nonempty PNG or JPEG of at most 4 MB (4,000,000 bytes).",
              );
              return;
            }
            working.current = true;
            setBusy(true);
            setError("");
            const current = new AbortController();
            controller.current = current;
            const body = new FormData();
            body.append("file", file);
            try {
              const result = await requestLive(
                "/moderation/image",
                submissionDetailSchema,
                { body, signal: current.signal },
              );
              if (!current.signal.aborted)
                router.push(`/live/submissions/${result.id}`);
            } catch (failure) {
              if (!current.signal.aborted)
                setError(
                  failure instanceof Error
                    ? failure.message
                    : "Could not analyze the image.",
                );
            } finally {
              working.current = false;
              if (!current.signal.aborted) setBusy(false);
            }
          }}
        >
          <h2>
            <ImagePlus aria-hidden="true" />
            Image upload
          </h2>
          <label className={styles.picker} htmlFor="live-image">
            <Upload size={36} strokeWidth={1.5} aria-hidden="true" />
            Image file
            <input
              id="live-image"
              type="file"
              accept="image/png,image/jpeg"
              aria-describedby="live-image-limits"
              disabled={busy}
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setError("");
              }}
            />
          </label>
          <p className={styles.note} id="live-image-limits">
            PNG or JPEG, up to 4 MB.
            {file &&
              ` Selected: ${file.name} (${(file.size / 1024).toFixed(0)} KiB).`}
          </p>
          <div className={styles.actions}>
            <Button type="submit" disabled={busy}>
              {busy && (
                <LoaderCircle className="spin" size={16} aria-hidden="true" />
              )}
              {busy ? "Analyzing image…" : "Analyze image"}
            </Button>
          </div>
          {error && <Notice error>{error}</Notice>}
        </form>
        <aside className={`${styles.side} ${styles.stack}`}>
          <h2>
            <ScanLine aria-hidden="true" />
            Image requirements
          </h2>
          <dl className={styles.limits}>
            <div>
              <dt>Each side</dt>
              <dd>50 to 7,200 pixels</dd>
            </div>
            <div>
              <dt>Total area</dt>
              <dd>Up to 16 megapixels</dd>
            </div>
          </dl>
          <p className={styles.note}>
            Azure analyzes the image. Sanitized evidence is saved privately.
          </p>
        </aside>
      </div>
    </div>
  );
}
