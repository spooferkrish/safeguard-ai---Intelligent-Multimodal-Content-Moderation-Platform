import type { ServiceCheck } from "@/types/health";

const stateLabels: Record<ServiceCheck["state"], string> = {
  checking: "Checking",
  available: "Available",
  unavailable: "Unavailable",
  unknown: "Not verified",
};

export function ServiceStatus({
  title,
  status,
}: {
  title: string;
  status: ServiceCheck;
}) {
  return (
    <section className="service-status" aria-label={title}>
      <div className="service-heading">
        <h3>{title}</h3>
        <span className={`status-label status-${status.state}`}>
          {stateLabels[status.state]}
        </span>
      </div>
      <p>{status.detail}</p>
    </section>
  );
}
