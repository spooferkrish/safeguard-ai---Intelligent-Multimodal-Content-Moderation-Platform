"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";

import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export function PublicFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="public-container">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="public-header">
        <Brand />
        <nav className="public-nav" aria-label="Main navigation">
          <Link className="desktop-public-link" href="/#workflow">
            How it works
          </Link>
          <Link className="auth-link" href="/login">
            Sign in
          </Link>
          <ThemeToggle />
          <Link className="desktop-public-link" href="/live/moderation/text">
            Live moderation
          </Link>
          <Link className="button button-primary" href="/dashboard">
            Explore preview
          </Link>
        </nav>
      </header>
      <main id="main-content" tabIndex={-1}>
        <div key={pathname} className="route-arrival">
          {children}
        </div>
      </main>
      <footer className="public-footer">
        <span>SafeGuard AI. Content decisions, with context.</span>
        <div className="row wrap">
          <Link href="/status">Service status</Link>
          <Link href="/register">Create an account</Link>
          <span>Interactive product preview</span>
        </div>
      </footer>
    </div>
  );
}
