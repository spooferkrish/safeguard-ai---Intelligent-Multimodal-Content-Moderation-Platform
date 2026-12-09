import { ConnectionStatus } from "@/components/connection-status";
import { apiBaseUrl } from "@/lib/config";

export default function Home() {
  const documentationUrl = new URL("/docs", apiBaseUrl).href;

  return (
    <div className="page-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="app-header">
        <div className="brand">
          <svg viewBox="0 0 32 36" fill="none" aria-hidden="true">
            <path
              d="M16 2 29 7v10c0 8-6 13-13 17C9 30 3 25 3 17V7L16 2Z"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="m10 17 4 4 8-9"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>SafeGuard AI</span>
        </div>
        <a
          className="reference-link"
          href={documentationUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          API reference
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </header>

      <main id="main-content" tabIndex={-1}>
        <div className="page-heading">
          <h1>System status</h1>
          <p>Check the services behind SafeGuard AI.</p>
        </div>
        <ConnectionStatus />
        <aside className="phase-note" aria-label="Current availability">
          <h2>A foundation for safer content</h2>
          <p>
            Connection checks are available. Text and image moderation will
            arrive in a later phase.
          </p>
        </aside>
        <noscript>
          <p className="noscript-note">
            Enable JavaScript to check live connections. The API reference is
            available without JavaScript.
          </p>
        </noscript>
      </main>

      <footer className="app-footer">
        <span>SafeGuard AI</span>
        <span>Intelligent Multimodal Content Moderation Platform</span>
      </footer>
    </div>
  );
}
