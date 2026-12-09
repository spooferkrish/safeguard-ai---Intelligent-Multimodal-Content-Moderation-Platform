"use client";

import { ServiceStatus } from "@/components/service-status";
import { Button } from "@/components/ui/button";
import { useConnectionStatus } from "@/hooks/use-connection-status";

export function ConnectionStatus() {
  const { backend, database, isChecking, checkedAt, retry } =
    useConnectionStatus();
  const available =
    backend.state === "available" && database.state === "available";
  const summary = isChecking
    ? "Checking connections"
    : available
      ? "Connections available"
      : "Connection needs attention";

  return (
    <section className="connection-panel" aria-labelledby="connection-title">
      <div className="connection-summary">
        <div>
          <p className="summary-status" role="status" aria-atomic="true">
            <span
              className={`signal signal-${isChecking ? "checking" : available ? "available" : "unavailable"}`}
              aria-hidden="true"
            />
            {isChecking
              ? "Check in progress"
              : available
                ? "Services responding"
                : "Check the service details"}
          </p>
          <h2 id="connection-title">{summary}</h2>
          <p className="summary-description">
            {isChecking
              ? "Contacting the backend and database."
              : available
                ? "The backend and database responded to the latest check."
                : "Review the connection details below, then retry."}
          </p>
        </div>
        <Button onClick={retry} disabled={isChecking} className="retry-button">
          {isChecking ? "Checking…" : "Retry checks"}
        </Button>
      </div>

      <div className="service-grid" aria-busy={isChecking}>
        <ServiceStatus title="Backend service" status={backend} />
        <ServiceStatus title="Database" status={database} />
      </div>

      <div className="check-footer">
        <span>
          {checkedAt ? (
            <>
              Last checked{" "}
              <time dateTime={checkedAt.toISOString()}>
                {checkedAt.toLocaleTimeString(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </time>
            </>
          ) : (
            "Waiting for the first check"
          )}
        </span>
        <span>Checked on page load and when you retry</span>
      </div>
    </section>
  );
}
