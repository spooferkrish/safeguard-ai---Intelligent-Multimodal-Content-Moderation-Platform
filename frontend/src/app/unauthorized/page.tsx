import Link from "next/link";
import { PublicFrame } from "@/components/public-frame";

export default function UnauthorizedPage() {
  return (
    <PublicFrame>
      <section className="glass panel stack">
        <h1>Access unavailable</h1>
        <p>Your account does not have permission to open this page.</p>
        <Link className="button button-primary" href="/live">
          Return to your workspace
        </Link>
        <Link className="text-link" href="/dashboard">
          Explore the public sample
        </Link>
      </section>
    </PublicFrame>
  );
}
