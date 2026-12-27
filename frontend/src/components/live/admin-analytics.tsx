"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Eye,
  Layers,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";

import { CategoryChart, TrendChart } from "@/components/analytics/charts";
import { DataState } from "@/components/live/data";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import { useLiveQuery } from "@/hooks/use-live-query";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { analyticsRangeSchema, defaultAnalyticsRange } from "@/lib/analytics";
import { categoryLabels } from "@/lib/moderation";
import {
  categoryAnalyticsSchema,
  moderatorAnalyticsSchema,
  overviewSchema,
  trendsSchema,
} from "@/services/admin";
import { reviewOutcomeLabels } from "@/services/workspace";

import styles from "./admin-analytics.module.css";

type IconComponent = typeof Activity;
type Tone = "primary" | "positive" | "negative" | "warning";

type Metric = {
  label: string;
  value: number;
  icon: IconComponent;
  tone: Tone;
  share: number;
  caption: string;
};

const PRESETS = [7, 30, 90] as const;

const integerFormat = new Intl.NumberFormat("en-US");
const shortDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const longDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const actionPresentation = {
  approve: { icon: CheckCircle2, tone: "positive" },
  reject: { icon: XCircle, tone: "negative" },
  escalate: { icon: ShieldAlert, tone: "warning" },
  request_review: { icon: Eye, tone: "primary" },
} as const satisfies Record<
  keyof typeof reviewOutcomeLabels,
  { icon: IconComponent; tone: Tone }
>;

function parseUtcDate(value: string) {
  return new Date(`${value}T00:00:00Z`);
}

function inclusiveDays(from: string, to: string) {
  return (
    Math.round(
      (parseUtcDate(to).getTime() - parseUtcDate(from).getTime()) / 86_400_000,
    ) + 1
  );
}

function formatRangeLabel(from: string, to: string) {
  const start = parseUtcDate(from);
  const end = parseUtcDate(to);
  if (from === to) return longDate.format(start);
  return start.getUTCFullYear() === end.getUTCFullYear()
    ? `${shortDate.format(start)} – ${longDate.format(end)}`
    : `${longDate.format(start)} – ${longDate.format(end)}`;
}

function presetRange(days: number) {
  const today = new Date();
  return {
    from_date: new Date(today.getTime() - (days - 1) * 86_400_000)
      .toISOString()
      .slice(0, 10),
    to_date: today.toISOString().slice(0, 10),
  };
}

function percentage(part: number, whole: number) {
  if (whole <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((part / whole) * 100)));
}

function initials(username: string) {
  return username.trim().slice(0, 2).toUpperCase() || "??";
}

function useCountUp(target: number, duration = 900) {
  const reduceMotion = usePrefersReducedMotion();
  const [display, setDisplay] = useState(0);
  const current = useRef(0);

  useEffect(() => {
    if (reduceMotion) {
      current.current = target;
      return;
    }
    let frame = 0;
    const from = current.current;
    const started = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(from + (target - from) * eased);
      current.current = next;
      setDisplay(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [duration, reduceMotion, target]);

  return reduceMotion ? target : display;
}

function PanelHeading({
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

function MetricCard({ metric, index }: { metric: Metric; index: number }) {
  const Icon = metric.icon;
  const display = useCountUp(metric.value);
  const style = {
    "--i": index,
    "--fill": `${metric.share}%`,
  } as CSSProperties;

  return (
    <div
      className={`glass ${styles.metricCard}`}
      data-tone={metric.tone}
      style={style}
      role="group"
      aria-label={metric.label}
    >
      <span className={styles.metricSheen} aria-hidden="true" />
      <div className={styles.metricTop}>
        <span className={styles.metricIcon} aria-hidden="true">
          <Icon size={19} strokeWidth={2} />
        </span>
        <span className={styles.metricIndex} aria-hidden="true">
          {String(index + 1).padStart(2, "0")}
        </span>
      </div>
      <p className="metric-label">{metric.label}</p>
      <p className="metric-value">{integerFormat.format(display)}</p>
      <div className={styles.metricMeter} aria-hidden="true">
        <span />
      </div>
      <p className={styles.metricFoot}>{metric.caption}</p>
    </div>
  );
}

export function AdminAnalytics() {
  const [range, setRange] = useState(() => defaultAnalyticsRange());
  const [draft, setDraft] = useState(range);
  const [error, setError] = useState("");
  const [offset, setOffset] = useState(0);
  const query = new URLSearchParams(range);
  const overview = useLiveQuery(`/analytics/overview?${query}`, overviewSchema);
  const trends = useLiveQuery(`/analytics/trends?${query}`, trendsSchema);
  const categories = useLiveQuery(
    `/analytics/categories?${query}`,
    categoryAnalyticsSchema,
  );
  const moderators = useLiveQuery(
    `/analytics/moderators?${query}&limit=10&offset=${offset}`,
    moderatorAnalyticsSchema,
  );
  const loading =
    overview.loading ||
    trends.loading ||
    categories.loading ||
    moderators.loading;
  const rangeKey = `${range.from_date}:${range.to_date}`;
  const rangeDays = inclusiveDays(range.from_date, range.to_date);
  const today = new Date().toISOString().slice(0, 10);
  const chartData = trends.data?.items.map((day) => ({
    date: day.date,
    total: day.total,
    approved: day.by_status.approved,
    blocked: day.by_status.blocked,
    review: day.by_status.review,
  }));
  const peakDay =
    chartData && chartData.length > 0
      ? chartData.reduce((best, day) => (day.total > best.total ? day : best))
      : null;
  const dailyAverage =
    chartData && chartData.length > 0
      ? (
          chartData.reduce((sum, day) => sum + day.total, 0) / chartData.length
        ).toFixed(1)
      : null;

  function applyPreset(days: number) {
    const next = presetRange(days);
    setRange(next);
    setDraft(next);
    setOffset(0);
    setError("");
  }

  function reloadAll() {
    overview.reload();
    trends.reload();
    categories.reload();
    moderators.reload();
  }

  const metrics: Metric[] = overview.data
    ? (() => {
        const total = overview.data.total;
        const textCount = overview.data.by_content_type.text;
        const imageCount = overview.data.by_content_type.image;
        const shareCaption = (count: number) =>
          total > 0
            ? `${percentage(count, total)}% of all submissions`
            : "No submissions in range";
        return [
          {
            label: "Total submissions",
            value: total,
            icon: Layers,
            tone: "primary",
            share: total > 0 ? 100 : 0,
            caption: `${textCount} text · ${imageCount} ${
              imageCount === 1 ? "image" : "images"
            }`,
          },
          {
            label: "Approved submissions",
            value: overview.data.by_status.approved,
            icon: CheckCircle2,
            tone: "positive",
            share: percentage(overview.data.by_status.approved, total),
            caption: shareCaption(overview.data.by_status.approved),
          },
          {
            label: "Blocked / rejected",
            value: overview.data.by_status.blocked,
            icon: ShieldX,
            tone: "negative",
            share: percentage(overview.data.by_status.blocked, total),
            caption: shareCaption(overview.data.by_status.blocked),
          },
          {
            label: "Pending reviews",
            value: overview.data.by_status.review,
            icon: Clock3,
            tone: "warning",
            share: percentage(overview.data.by_status.review, total),
            caption: shareCaption(overview.data.by_status.review),
          },
          {
            label: "High-risk submissions",
            value: overview.data.high_risk_count,
            icon: ShieldAlert,
            tone: "negative",
            share: percentage(overview.data.high_risk_count, total),
            caption: shareCaption(overview.data.high_risk_count),
          },
        ];
      })()
    : [];

  return (
    <div className={styles.dashboard}>
      <section className={`glass ${styles.hero}`}>
        <div className={styles.heroInner}>
          <PageHeading
            title="Moderation dashboard"
            description="Original evidence, current outcomes, and the people making moderation decisions."
          >
            <Link
              className={`button button-primary ${styles.cta}`}
              href="/live/reviews"
            >
              Open review queue
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </PageHeading>
          <div className={styles.heroStrip}>
            <span className={styles.liveChip}>
              <span className={styles.pulseDot} aria-hidden="true" />
              Live overview
            </span>
            <span className={styles.heroChip}>
              <CalendarDays size={15} aria-hidden="true" />
              <span>{formatRangeLabel(range.from_date, range.to_date)}</span>
            </span>
            <span className={styles.heroChip}>
              <Clock3 size={15} aria-hidden="true" />
              <span>
                <strong>{rangeDays}</strong> {rangeDays === 1 ? "day" : "days"}
              </span>
            </span>
            <span className={styles.heroChip}>
              <Layers size={15} aria-hidden="true" />
              <span>UTC reporting</span>
            </span>
          </div>
        </div>
      </section>

      <form
        className={`glass ${styles.filterBar}`}
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = analyticsRangeSchema.safeParse(draft);
          if (!parsed.success) {
            setError(
              parsed.error.issues[0]?.message ?? "Check the date range.",
            );
            return;
          }
          setRange(parsed.data);
          setOffset(0);
          setError("");
        }}
      >
        <div className={styles.filterHead}>
          <div className={styles.filterIntro}>
            <span className={styles.filterIcon} aria-hidden="true">
              <CalendarDays size={19} aria-hidden="true" />
            </span>
            <div>
              <p className={styles.filterTitle}>Reporting window</p>
              <p className={styles.filterHint}>
                Shape the view by UTC creation and action dates.
              </p>
            </div>
          </div>
          <div
            className={styles.presetGroup}
            role="group"
            aria-label="Quick date ranges"
          >
            {PRESETS.map((days) => (
              <button
                key={days}
                type="button"
                className={styles.presetButton}
                aria-pressed={
                  range.to_date === today && rangeDays === days
                    ? "true"
                    : "false"
                }
                onClick={() => applyPreset(days)}
              >
                {days} days
              </button>
            ))}
          </div>
        </div>
        <div className={styles.filterControls}>
          <div className={styles.dateFields}>
            <label className={styles.dateField}>
              From date (UTC)
              <input
                className="input"
                type="date"
                required
                value={draft.from_date}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    from_date: event.target.value,
                  }))
                }
              />
            </label>
            <label className={styles.dateField}>
              To date (UTC)
              <input
                className="input"
                type="date"
                required
                value={draft.to_date}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    to_date: event.target.value,
                  }))
                }
              />
            </label>
          </div>
          <div className={styles.filterActions}>
            <Button type="submit" className={styles.applyButton}>
              <Sparkles size={16} aria-hidden="true" />
              Apply dates
            </Button>
            <button
              type="button"
              className={`${styles.refreshButton} ${
                loading ? styles.spinning : ""
              }`}
              aria-label="Refresh dashboard"
              title="Refresh dashboard"
              disabled={loading}
              onClick={reloadAll}
            >
              <RefreshCw size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        {error && (
          <div className={styles.filterError}>
            <Notice error>{error}</Notice>
          </div>
        )}
      </form>

      <p className={styles.rangeNote}>
        <span className={styles.rangeNoteDot} aria-hidden="true" />
        <span>
          Showing <strong>{range.from_date}</strong> through{" "}
          <strong>{range.to_date}</strong> (UTC). Submission metrics use
          creation dates; reviewer activity uses action dates.
        </span>
      </p>

      <DataState {...overview} />
      {overview.data && (
        <section
          className={styles.overviewBlock}
          aria-label="Submission summary"
        >
          <div className={styles.metricGrid}>
            {metrics.map((metric, index) => (
              <MetricCard
                key={`${rangeKey}-${metric.label}`}
                metric={metric}
                index={index}
              />
            ))}
          </div>
          <p className={styles.overviewNote}>
            <ShieldCheck
              size={16}
              className={styles.noteIcon}
              aria-hidden="true"
            />
            <span>
              High risk means original severity 6 or above.{" "}
              {overview.data.unassessed_count} submissions have no completed
              analysis. Blocked totals include automatic policy blocks and human
              rejections.
            </span>
          </p>
          {overview.data.total === 0 && (
            <Notice>
              No submissions were created in this period. Reviewer activity can
              include older submissions.
            </Notice>
          )}
        </section>
      )}

      <div className={styles.chartGrid}>
        <section
          className={`glass ${styles.panel}`}
          style={{ "--i": 0 } as CSSProperties}
        >
          <div className={styles.panelBody}>
            <PanelHeading
              icon={TrendingUp}
              title="Moderation trends"
              subtitle="Daily volume across the selected window"
              aside={
                peakDay && dailyAverage ? (
                  <div className={styles.trendStats}>
                    <span className={styles.statChip}>
                      Peak <strong>{peakDay.total}</strong>{" "}
                      <span>· {peakDay.date.slice(5).replace("-", "/")}</span>
                    </span>
                    <span className={styles.statChip}>
                      Avg <strong>{dailyAverage}</strong> <span>/ day</span>
                    </span>
                  </div>
                ) : undefined
              }
            />
            <DataState {...trends} />
            {chartData && (
              <TrendChart
                data={chartData}
                label="Live submissions by UTC creation date and current outcome"
              />
            )}
            <p className={styles.panelNote}>
              Totals include processing and failed submissions. Outcomes reflect
              the current status of each submission.
            </p>
          </div>
        </section>

        <section
          className={`glass ${styles.panel}`}
          style={{ "--i": 1 } as CSSProperties}
        >
          <div className={styles.panelBody}>
            <PanelHeading
              icon={ScanSearch}
              title="Category distribution"
              subtitle="Which moderation categories were flagged"
            />
            <DataState {...categories} />
            {categories.data && (
              <>
                <CategoryChart
                  key={rangeKey}
                  rows={categories.data.items.map((row) => ({
                    category: row.category,
                    count: row.flagged_count,
                  }))}
                />
                <details className={`${styles.disclosure} small muted`}>
                  <summary>
                    <ChevronRight size={17} aria-hidden="true" />
                    View severity distribution
                  </summary>
                  <div className={`table-wrap ${styles.disclosureTable}`}>
                    <table className="data-table">
                      <caption className="sr-only">
                        Severity distribution by category
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col">Category</th>
                          <th scope="col">Severity</th>
                          <th scope="col">Submissions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {categories.data.items.flatMap((row) =>
                          Object.entries(row.severity_counts).map(
                            ([level, count]) => (
                              <tr key={`${row.category}-${level}`}>
                                <td>{categoryLabels[row.category]}</td>
                                <td>{level}</td>
                                <td>{count}</td>
                              </tr>
                            ),
                          ),
                        )}
                      </tbody>
                    </table>
                  </div>
                </details>
                <p className={styles.panelNote}>
                  Categories overlap. {categories.data.assessed_count}{" "}
                  submissions have original analysis.
                </p>
              </>
            )}
          </div>
        </section>
      </div>

      <section
        className={`glass ${styles.panel}`}
        style={{ "--i": 2 } as CSSProperties}
      >
        <div className={styles.panelBody}>
          <PanelHeading
            icon={Users}
            title="Reviewer activity"
            subtitle="Human decisions recorded by the team"
            aside={
              moderators.data ? (
                <span className={styles.countBadge}>
                  {moderators.data.moderators.total}{" "}
                  {moderators.data.moderators.total === 1
                    ? "reviewer"
                    : "reviewers"}
                </span>
              ) : undefined
            }
          />
          <DataState {...moderators} />
          {moderators.data && (
            <>
              {moderators.data.moderators.items.length ? (
                <div className={`table-wrap ${styles.tableScroller}`}>
                  <table
                    className={`data-table responsive-table ${styles.reviewerTable}`}
                  >
                    <thead>
                      <tr>
                        <th scope="col">Reviewer</th>
                        <th scope="col">Actions</th>
                        <th scope="col">Submissions</th>
                        <th scope="col">Approved</th>
                        <th scope="col">Rejected</th>
                        <th scope="col">Escalated</th>
                        <th scope="col">Additional review</th>
                      </tr>
                    </thead>
                    <tbody>
                      {moderators.data.moderators.items.map((row, index) => (
                        <tr
                          key={row.moderator_id}
                          style={{ "--i": index } as CSSProperties}
                        >
                          <td data-label="Reviewer">
                            <div className={styles.reviewerIdentity}>
                              <span
                                className={styles.avatar}
                                aria-hidden="true"
                              >
                                {initials(row.username)}
                                <i
                                  className={styles.presence}
                                  data-active={row.is_active}
                                />
                              </span>
                              <div>
                                <strong className={styles.reviewerName}>
                                  {row.username}
                                </strong>
                                {!row.is_active && (
                                  <p className={styles.reviewerMeta}>
                                    Inactive account
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td data-label="Actions">
                            <span
                              className={styles.numPill}
                              data-neutral="true"
                            >
                              {row.total_actions}
                            </span>
                          </td>
                          <td data-label="Submissions">
                            <span className={styles.numPill}>
                              {row.submissions_reviewed}
                            </span>
                          </td>
                          <td data-label="Approved">
                            <span
                              className={styles.numPill}
                              data-tone="positive"
                              data-zero={
                                row.action_counts.approve === 0
                                  ? "true"
                                  : undefined
                              }
                            >
                              {row.action_counts.approve}
                            </span>
                          </td>
                          <td data-label="Rejected">
                            <span
                              className={styles.numPill}
                              data-tone="negative"
                              data-zero={
                                row.action_counts.reject === 0
                                  ? "true"
                                  : undefined
                              }
                            >
                              {row.action_counts.reject}
                            </span>
                          </td>
                          <td data-label="Escalated">
                            <span
                              className={styles.numPill}
                              data-tone="warning"
                              data-zero={
                                row.action_counts.escalate === 0
                                  ? "true"
                                  : undefined
                              }
                            >
                              {row.action_counts.escalate}
                            </span>
                          </td>
                          <td data-label="Additional review">
                            <span
                              className={styles.numPill}
                              data-tone="primary"
                              data-zero={
                                row.action_counts.request_review === 0
                                  ? "true"
                                  : undefined
                              }
                            >
                              {row.action_counts.request_review}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className={styles.emptyState}>
                  <span className={styles.emptyIconWrap} aria-hidden="true">
                    <span className={styles.emptyOrbit} />
                    <span className={styles.emptyIcon}>
                      <UserCheck size={20} />
                    </span>
                  </span>
                  <div>
                    <p className={styles.emptyTitle}>
                      No reviewer actions in this period.
                    </p>
                    <p className={styles.emptyText}>
                      Once a moderator approves, rejects, escalates, or requests
                      another review, their totals will appear here.
                    </p>
                  </div>
                </div>
              )}
              <div className={styles.pagination}>
                <span>
                  {moderators.data.moderators.total} reviewers with recorded
                  activity
                </span>
                {moderators.data.moderators.total > 0 && (
                  <div className={styles.paginationButtons}>
                    <Button
                      variant="secondary"
                      disabled={!offset}
                      onClick={() => setOffset(Math.max(0, offset - 10))}
                    >
                      Previous reviewers
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={offset + 10 >= moderators.data.moderators.total}
                      onClick={() => setOffset(offset + 10)}
                    >
                      Next reviewers
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      <section
        className={`glass ${styles.panel}`}
        style={{ "--i": 3 } as CSSProperties}
      >
        <div className={styles.panelBody}>
          <PanelHeading
            icon={Activity}
            title="Recent moderator activities"
            subtitle="The latest decisions in this reporting window"
          />
          <DataState {...moderators} />
          {moderators.data &&
            (moderators.data.recent_actions.length ? (
              <ol className={styles.activityList}>
                {moderators.data.recent_actions.map((action, index) => {
                  const presentation = actionPresentation[action.action];
                  const ActionIcon = presentation.icon;
                  return (
                    <li
                      key={action.id}
                      className={styles.activityItem}
                      data-tone={presentation.tone}
                      style={{ "--i": index } as CSSProperties}
                    >
                      <span className={styles.activityBadge} aria-hidden="true">
                        <ActionIcon size={18} />
                      </span>
                      <div className={styles.activityContent}>
                        <p className={styles.activityText}>
                          <strong>{action.moderator_username}</strong>{" "}
                          <span className={styles.activityVerb}>
                            {reviewOutcomeLabels[action.action]}
                          </span>{" "}
                          <Link
                            className={styles.activityLink}
                            href={`/live/reviews/${action.submission_id}`}
                          >
                            submission {action.submission_id}
                            <ArrowUpRight
                              size={13}
                              className={styles.activityGo}
                              aria-hidden="true"
                            />
                          </Link>
                        </p>
                        <time
                          className={styles.activityTime}
                          dateTime={action.created_at}
                        >
                          {new Date(action.created_at).toLocaleString()}
                        </time>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className={`${styles.emptyState} ${styles.emptyCompact}`}>
                <span className={styles.emptyIconWrap} aria-hidden="true">
                  <span className={styles.emptyOrbit} />
                  <span className={styles.emptyIcon}>
                    <Activity size={19} />
                  </span>
                </span>
                <div>
                  <p className={styles.emptyTitle}>
                    No moderator activity recorded in this period.
                  </p>
                  <p className={styles.emptyText}>
                    Activity from reviewer decisions will appear here as soon as
                    the first action is recorded.
                  </p>
                </div>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}
