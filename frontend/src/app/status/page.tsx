import type { Metadata } from "next";

import { ConnectionStatus } from "@/components/connection-status";
import { PublicFrame } from "@/components/public-frame";
import { apiBaseUrl } from "@/lib/config";

export const metadata: Metadata = { title: "System status" };

export default function StatusPage() {
  return (
    <PublicFrame>
      <section className="status-page">
        <div className="view-header">
          <div>
            <h1>System status</h1>
            <p>Check the services behind SafeGuard AI.</p>
          </div>
          <a
            className="text-link"
            href={new URL("/docs", apiBaseUrl).href}
            target="_blank"
            rel="noopener noreferrer"
          >
            API reference<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
        <ConnectionStatus />
        <p className="muted" style={{ marginTop: 24 }}>
          These checks use the real backend and database. The product workspace
          uses labelled sample data.
        </p>
        <noscript>
          <p>
            Enable JavaScript to check live connections. The API reference is
            available without JavaScript.
          </p>
        </noscript>
      </section>
    </PublicFrame>
  );
}
