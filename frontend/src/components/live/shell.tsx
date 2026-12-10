"use client";

import { Activity, FileText, LayoutDashboard, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const links = [
  { href: "/live/moderation/text", label: "Text moderation", icon: FileText },
  { href: "/status", label: "Service status", icon: Activity },
  { href: "/dashboard", label: "Sample workspace", icon: LayoutDashboard },
];

export function LiveShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const navigation = links.map(({ href, label, icon: Icon }) => (
    <Link
      key={href}
      href={href}
      className="nav-item"
      title={label}
      aria-current={pathname === href ? "page" : undefined}
    >
      <Icon size={18} aria-hidden="true" />
      <span className="nav-label">{label}</span>
    </Link>
  ));
  return (
    <div className="workspace-frame live-workspace">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside
        className="sidebar glass desktop-sidebar"
        aria-label="Live workspace sidebar"
      >
        <div className="sidebar-brand">
          <Brand />
        </div>
        <nav className="nav-section" aria-label="Live workspace">
          {navigation}
        </nav>
        <div className="sidebar-bottom">
          <p className="muted small">Local moderation workspace</p>
          <p className="small">Real Azure analysis</p>
        </div>
      </aside>
      <div className="workspace-main glass">
        <header className="topbar">
          <div className="topbar-left">
            <div>
              <span className="row">
                <ShieldCheck size={16} aria-hidden="true" />
                Live workspace
              </span>
              <p className="topbar-caption">Content decisions, with context</p>
            </div>
          </div>
          <div className="topbar-right">
            <span className="preview-badge">Live Azure tools</span>
            <ThemeToggle />
          </div>
        </header>
        <nav
          className="live-mobile-navigation"
          aria-label="Live mobile navigation"
        >
          {navigation}
        </nav>
        <main id="main-content" className="workspace-content" tabIndex={-1}>
          <div className="preview-notice">
            <span>
              Real Azure requests use your quota. Nothing is published
              automatically.
            </span>
          </div>
          <div key={pathname} className="route-arrival">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
