import type { CSSProperties, ReactNode } from "react";

import { PageHeading } from "@/components/workspace/page-heading";

import styles from "./workspace-ui.module.css";

type IconComponent = typeof import("lucide-react").Activity;

export function WorkspacePage({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className ? `${styles.page} ${className}` : styles.page}>
      {children}
    </div>
  );
}

export function Chip({
  icon: Icon,
  children,
  live = false,
}: {
  icon?: IconComponent;
  children: ReactNode;
  live?: boolean;
}) {
  return (
    <span className={live ? `${styles.chip} ${styles.chipLive}` : styles.chip}>
      {live ? (
        <span className={styles.pulseDot} aria-hidden="true" />
      ) : Icon ? (
        <Icon size={15} aria-hidden="true" />
      ) : null}
      <span>{children}</span>
    </span>
  );
}

export function PageHero({
  title,
  description,
  children,
  chips,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  chips?: ReactNode;
}) {
  return (
    <section className={`glass ${styles.hero}`}>
      <div className={styles.heroInner}>
        <PageHeading title={title} description={description}>
          {children}
        </PageHeading>
        {chips && <div className={styles.chips}>{chips}</div>}
      </div>
    </section>
  );
}

export function FilterHeading({
  icon: Icon,
  title,
  hint,
  aside,
}: {
  icon: IconComponent;
  title: string;
  hint?: string;
  aside?: ReactNode;
}) {
  return (
    <div className={styles.filterHead}>
      <div className={styles.filterIntro}>
        <span className={styles.filterIcon} aria-hidden="true">
          <Icon size={19} aria-hidden="true" />
        </span>
        <div>
          <div className={styles.filterTitle}>{title}</div>
          {hint && <p className={styles.filterHint}>{hint}</p>}
        </div>
      </div>
      {aside}
    </div>
  );
}

export function CountBadge({ children }: { children: ReactNode }) {
  return <span className={styles.badge}>{children}</span>;
}

export function PanelHeading({
  icon: Icon,
  title,
  subtitle,
  aside,
}: {
  icon: IconComponent;
  title: string;
  subtitle?: string;
  aside?: ReactNode;
}) {
  return (
    <div className={styles.panelHeading}>
      <div className={styles.panelTitleGroup}>
        <span className={styles.panelIcon} aria-hidden="true">
          <Icon size={19} aria-hidden="true" />
        </span>
        <div>
          <h2 className={styles.panelTitle}>{title}</h2>
          {subtitle && <p className={styles.panelSubtitle}>{subtitle}</p>}
        </div>
      </div>
      {aside}
    </div>
  );
}

export function Panel({
  children,
  index = 0,
  className,
}: {
  children: ReactNode;
  index?: number;
  className?: string;
}) {
  return (
    <section
      className={
        className
          ? `glass ${styles.panel} ${className}`
          : `glass ${styles.panel}`
      }
      style={{ "--i": index } as CSSProperties}
    >
      {children}
    </section>
  );
}
