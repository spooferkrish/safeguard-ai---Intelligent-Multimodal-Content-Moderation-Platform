"use client";

import { useEffect, useState } from "react";

import { ApiError } from "@/services/api";
import { getHealth, getReadiness } from "@/services/health";
import type { ConnectionStatus } from "@/types/health";

const initialStatus: ConnectionStatus = {
  backend: { state: "checking", detail: "Checking the backend connection." },
  database: { state: "checking", detail: "Checking database availability." },
  isChecking: true,
  checkedAt: null,
};

export function useConnectionStatus() {
  const [status, setStatus] = useState(initialStatus);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function checkConnections() {
      const [backend, database] = await Promise.allSettled([
        getHealth(controller.signal),
        getReadiness(controller.signal),
      ]);
      if (controller.signal.aborted) return;

      setStatus({
        backend:
          backend.status === "fulfilled"
            ? { state: "available", detail: "The backend is responding." }
            : {
                state: "unavailable",
                detail:
                  "Could not reach the backend. Check that it is running and retry.",
              },
        database:
          database.status === "fulfilled"
            ? {
                state: "available",
                detail: "The database connection is available.",
              }
            : database.reason instanceof ApiError &&
                database.reason.status === 503
              ? {
                  state: "unavailable",
                  detail: "The backend could not connect to the database.",
                }
              : {
                  state: "unknown",
                  detail: "Database availability could not be verified.",
                },
        isChecking: false,
        checkedAt: new Date(),
      });
    }

    void checkConnections();
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setStatus((previous) => ({ ...previous, isChecking: true }));
    setAttempt((previous) => previous + 1);
  }

  return { ...status, retry };
}
