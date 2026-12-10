"use client";

import { useEffect, useReducer, useState } from "react";
import type { z } from "zod";
import { requestLive } from "@/services/live-moderation";

export function useLiveQuery<T>(path: string, schema: z.ZodType<T>) {
  const [revision, reload] = useReducer((value: number) => value + 1, 0);
  const [result, setResult] = useState<{
    path: string;
    revision: number;
    data: T | null;
    error: string;
  }>({ path: "", revision: -1, data: null, error: "" });
  useEffect(() => {
    const controller = new AbortController();
    void requestLive(path, schema, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted)
          setResult({ path, revision, data, error: "" });
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted)
          setResult({
            path,
            revision,
            data: null,
            error:
              failure instanceof Error
                ? failure.message
                : "Could not load this page.",
          });
      });
    return () => controller.abort();
  }, [path, schema, revision]);
  const loading = result.path !== path || result.revision !== revision;
  return {
    data: loading ? null : result.data,
    error: loading ? "" : result.error,
    loading,
    reload,
  };
}
