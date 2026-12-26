import { AlertCircle, Inbox, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

export function EmptyState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <Inbox size={26} aria-hidden="true" />
      <h2>{title}</h2>
      <p>{description}</p>
      {children}
    </div>
  );
}
export function ErrorState({ retry }: { retry: () => void }) {
  return (
    <div className="empty-state" role="alert">
      <AlertCircle size={26} aria-hidden="true" />
      <h2>Workspace unavailable</h2>
      <p>
        We couldn’t load the workspace data. Check your connection and retry.
      </p>
      <Button onClick={retry}>Retry loading</Button>
    </div>
  );
}
export function LoadingState() {
  return (
    <div className="loading-state" role="status" aria-label="Loading workspace">
      <LoaderCircle size={20} className="spin" aria-hidden="true" />
      <span>Loading workspace…</span>
      <div className="skeleton-row">
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
export function Notice({
  children,
  error = false,
  live = false,
}: {
  children: React.ReactNode;
  error?: boolean;
  live?: boolean;
}) {
  return (
    <p
      className={`notice ${error ? "notice-error" : ""}`}
      role={error ? "alert" : live ? "status" : undefined}
    >
      {children}
    </p>
  );
}
