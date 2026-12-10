"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Activity,
  RotateCcw,
  BarChart3,
  ClipboardList,
  FileText,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Brand } from "@/components/brand";
import { PreviewBoundary, usePreview } from "@/components/preview/provider";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useSidebarPreference } from "@/hooks/use-sidebar-preference";

const navigation = [
  {
    label: "Live tools",
    items: [
      {
        href: "/live/moderation/text",
        label: "Live text moderation",
        icon: ShieldCheck,
      },
    ],
  },
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/moderation/text", label: "Text moderation", icon: FileText },
      { href: "/moderation/image", label: "Image moderation", icon: ImageIcon },
      { href: "/review-queue", label: "Review queue", icon: ClipboardList },
      { href: "/history", label: "Submission history", icon: History },
      { href: "/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Manage",
    items: [
      { href: "/users", label: "User management", icon: Users },
      {
        href: "/policies",
        label: "Moderation policies",
        icon: SlidersHorizontal,
      },
      { href: "/settings", label: "Account settings", icon: Settings },
    ],
  },
];

function Navigation({
  compact = false,
  onNavigate,
}: {
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { workspace } = usePreview();
  const pending = workspace?.submissions.filter(
    (item) => item.outcome === "review",
  ).length;
  return (
    <>
      {navigation.map((group) => (
        <nav key={group.label} className="nav-section" aria-label={group.label}>
          {!compact && <p className="nav-section-title">{group.label}</p>}
          {group.items.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              title={label}
              aria-label={label}
              onClick={onNavigate}
              aria-current={
                pathname === href ||
                (href === "/history" && pathname.startsWith("/submissions/"))
                  ? "page"
                  : undefined
              }
              className="nav-item"
            >
              <Icon size={18} aria-hidden="true" />
              {!compact && <span className="nav-label">{label}</span>}
              {!compact &&
                href === "/review-queue" &&
                pending !== undefined &&
                pending > 0 && <span className="nav-count">{pending}</span>}
            </Link>
          ))}
        </nav>
      ))}
    </>
  );
}

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { workspace, reload } = usePreview();
  const { collapsed, toggle } = useSidebarPreference();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const name = workspace?.profile.name ?? "Sample account";
  return (
    <div className={`workspace-frame ${collapsed ? "is-collapsed" : ""}`}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside
        data-sidebar="sidebar"
        className="sidebar glass desktop-sidebar"
        aria-label="Workspace sidebar"
      >
        <div className="sidebar-brand">
          <Brand compact={collapsed} />
        </div>
        <Navigation compact={collapsed} />
        <div className="sidebar-bottom">
          <Link href="/status" title="Service status" className="nav-item">
            <Activity size={18} aria-hidden="true" />
            {!collapsed && <span className="nav-label">Service status</span>}
          </Link>
          <div className="profile-chip">
            <span className="avatar" aria-hidden="true">
              {name
                .split(" ")
                .slice(0, 2)
                .map((part) => part[0])
                .join("")}
            </span>
            {!collapsed && (
              <div className="profile-info">
                <span>{name}</span>
                <p>Preview account</p>
              </div>
            )}
          </div>
        </div>
      </aside>
      <div className="workspace-main glass">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button desktop-collapse-control"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={toggle}
            >
              {collapsed ? (
                <PanelLeftOpen size={19} />
              ) : (
                <PanelLeftClose size={19} />
              )}
            </button>
            <button
              className="icon-button mobile-menu-control"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div>
              <span className="row">
                <ShieldCheck size={16} aria-hidden="true" />
                Sample workspace
              </span>
              <p className="topbar-caption">A clearer view of content risk</p>
            </div>
          </div>
          <div className="topbar-right">
            <span className="preview-badge">Interactive preview</span>
            <ThemeToggle />
            <Link
              className="icon-button"
              href="/settings"
              aria-label="Account settings"
            >
              <Settings size={18} />
            </Link>
          </div>
        </header>
        <main id="main-content" className="workspace-content" tabIndex={-1}>
          <div className="preview-notice">
            <span>
              Sample data. No live AI or authentication. Changes last until
              reset or refresh.
            </span>
            <button onClick={() => setResetOpen(true)}>
              <RotateCcw size={14} aria-hidden="true" /> Reset preview
            </button>
          </div>
          <PreviewBoundary>
            <div key={pathname} className="route-arrival">
              {children}
            </div>
          </PreviewBoundary>
        </main>
      </div>
      <Dialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset the sample workspace?"
        description="Temporary reviews, settings, profile changes and drafts will be cleared."
      >
        <div className="form-footer">
          <Button variant="secondary" onClick={() => setResetOpen(false)}>
            Keep changes
          </Button>
          <Button
            onClick={() => {
              setResetOpen(false);
              reload();
            }}
          >
            Reset sample data
          </Button>
        </div>
      </Dialog>
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="dialog-overlay" />
          <DialogPrimitive.Content className="mobile-nav-content glass">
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
              Workspace navigation
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="small muted">
              Browse the SafeGuard AI sample workspace.
            </DialogPrimitive.Description>
            <Navigation onNavigate={() => setMobileOpen(false)} />
            <Link
              className="nav-item"
              href="/status"
              onClick={() => setMobileOpen(false)}
            >
              <Activity size={18} />
              Service status
            </Link>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
