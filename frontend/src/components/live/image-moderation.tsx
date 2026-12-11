"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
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
    <>
      <PageHeading
        title="Live image moderation"
        description="Analyze a PNG or JPEG and retain private image evidence."
      />
      <form
        className="glass panel stack"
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
        <label className="field" htmlFor="live-image">
          Image file
          <input
            id="live-image"
            className="input"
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
        <p className="muted small" id="live-image-limits">
          PNG or JPEG, at most 4 MB, 50–7,200 pixels per side, and no more than
          16 million pixels in total.
        </p>
        {file && (
          <p className="muted">
            {file.name} · {(file.size / 1024).toFixed(0)} KiB
          </p>
        )}
        <Notice>
          Images are sent to Azure Content Safety. Sanitized evidence is saved
          privately; nothing is published.
        </Notice>
        <Button type="submit" disabled={busy}>
          {busy ? "Analyzing image…" : "Analyze image"}
        </Button>
        {error && <Notice error>{error}</Notice>}
      </form>
    </>
  );
}
