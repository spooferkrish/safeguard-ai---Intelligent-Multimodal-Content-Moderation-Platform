import Link from "next/link";
import { PublicFrame } from "@/components/public-frame";
import { EmptyState } from "@/components/ui/feedback";
export default function NotFound() {
  return (
    <PublicFrame>
      <section className="landing-section">
        <EmptyState
          title="This page isn’t here"
          description="Return to your workspace to continue."
        >
          <Link className="button button-primary" href="/live">
            Open workspace
          </Link>
        </EmptyState>
      </section>
    </PublicFrame>
  );
}
