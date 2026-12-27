"use client";

import {
  Activity,
  FileText,
  ShieldCheck,
  Image as ImageIcon,
  History,
  ClipboardList,
  Users,
  SlidersHorizontal,
  BarChart3,
  ScrollText,
  UserRound,
  LogOut,
  LoaderCircle,
  Menu,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useIdentity } from "@/components/auth/session";
import { signOut } from "@/services/auth";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";

import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const baseLinks = [
  { href: "/live/moderation/text", label: "Text moderation", icon: FileText },
  {
    href: "/live/moderation/image",
    label: "Image moderation",
    icon: ImageIcon,
  },
  { href: "/live/history", label: "My history", icon: History },
  { href: "/live/profile", label: "Your profile", icon: UserRound },
  { href: "/status", label: "Service status", icon: Activity },
];

export function LiveShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, endSession } = useIdentity();
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const links = [
    ...baseLinks.slice(0, 4),
    ...(user.role !== "user"
      ? [{ href: "/live/reviews", label: "Review queue", icon: ClipboardList }]
      : []),
    ...(user.role === "admin"
      ? [
          { href: "/live/admin/users", label: "User management", icon: Users },
          {
            href: "/live/admin/policies",
            label: "Moderation policies",
            icon: SlidersHorizontal,
          },
          {
            href: "/live/admin/submissions",
            label: "All submissions",
            icon: History,
          },
          {
            href: "/live/admin/analytics",
            label: "Dashboard",
            icon: BarChart3,
          },
          {
            href: "/live/admin/audit-logs",
            label: "Audit logs",
            icon: ScrollText,
          },
        ]
      : []),
    ...baseLinks.slice(4),
  ];
  const navigation = links.map(({ href, label, icon: Icon }) => (
    <Link
      key={href}
      href={href}
      className="nav-item"
      title={label}
      onClick={() => setMobileOpen(false)}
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
          <p className="small" style={{ overflowWrap: "anywhere" }}>
            {user.username}
          </p>
          <p className="muted small">{user.role}</p>
        </div>
      </aside>
      <div className="workspace-main glass">
        <header className="topbar">
          <div className="topbar-left">
            <button
              ref={menuTrigger}
              className="icon-button mobile-menu-control"
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
              aria-controls="live-navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div>
              <span className="row">
                <ShieldCheck size={16} aria-hidden="true" />
                Live workspace
              </span>
              <p className="topbar-caption">Content decisions, with context</p>
            </div>
          </div>
          <div
            className="topbar-right"
            role="group"
            aria-label="Account and appearance"
          >
            <div className="account-tools">
              <Link
                className="account-link"
                href="/live/profile"
                aria-label={`Your profile: ${user.username}, ${user.role}`}
                title={`Your profile: ${user.username}`}
              >
                <span className="account-seal" aria-hidden="true">
                  {Array.from(user.username).slice(0, 2).join("").toUpperCase()}
                </span>
                <span className="account-identity">
                  <strong>{user.username}</strong>
                  <small>{user.role}</small>
                </span>
              </Link>
              <Button
                variant="ghost"
                className="account-signout"
                aria-label={busy ? "Signing out" : "Sign out"}
                title="Sign out"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  try {
                    await signOut();
                    endSession();
                  } catch (failure) {
                    setError(
                      failure instanceof Error
                        ? failure.message
                        : "Could not sign out.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? (
                  <LoaderCircle size={17} className="spin" aria-hidden="true" />
                ) : (
                  <LogOut size={17} aria-hidden="true" />
                )}
                <span>{busy ? "Signing out..." : "Sign out"}</span>
              </Button>
            </div>
            <ThemeToggle />
          </div>
        </header>
        <main id="main-content" className="workspace-content" tabIndex={-1}>
          {error && <Notice error>{error}</Notice>}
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
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="dialog-overlay" />
          <DialogPrimitive.Content
            id="live-navigation"
            className="mobile-nav-content glass"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              menuTrigger.current?.focus();
            }}
          >
            <div className="section-heading">
              <Brand />
              <DialogPrimitive.Close
                className="icon-button"
                aria-label="Close navigation"
              >
                <X size={20} />
              </DialogPrimitive.Close>
            </div>
            <DialogPrimitive.Title className="sr-only">
              Live workspace navigation
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="small muted">
              {user.username}, {user.role}
            </DialogPrimitive.Description>
            <nav className="nav-section" aria-label="Live mobile navigation">
              {navigation}
            </nav>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
