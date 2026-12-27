"use client";

import { useId, useState, type CSSProperties } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";

import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { categoryLabels } from "@/lib/moderation";

import styles from "./charts.module.css";

export type TrendRow = {
  date: string;
  total: number;
  approved: number;
  blocked: number;
  review: number;
};
export type CategoryRow = {
  category: keyof typeof categoryLabels;
  count: number;
};

type ChartMode = "total" | "outcomes";

const tooltipDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const stackedKeys = ["approved", "review", "blocked"] as const;

type StackShapeProps = {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  height?: number | string;
  fill?: string;
  value?: number | string | [number, number];
  payload?: TrendRow;
  dataKey?: string | number;
};

function roundedTopPath(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height);
  return [
    `M ${x} ${y + height}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    `L ${x + width - r} ${y}`,
    `Q ${x + width} ${y} ${x + width} ${y + r}`,
    `L ${x + width} ${y + height}`,
    "Z",
  ].join(" ");
}

function StackedBarShape(props: StackShapeProps) {
  const x = Number(props.x ?? 0);
  const y = Number(props.y ?? 0);
  const width = Number(props.width ?? 0);
  const height = Number(props.height ?? 0);
  const value = props.value;
  const amount =
    typeof value === "number"
      ? value
      : Array.isArray(value)
        ? Number(value[1]) - Number(value[0])
        : Number(value ?? 0);
  if (!amount || width <= 0 || height <= 0 || !props.payload) return null;
  const present = stackedKeys.filter((key) => props.payload?.[key]);
  const isTop = present[present.length - 1] === String(props.dataKey);
  return (
    <path
      d={roundedTopPath(x, y, width, height, isTop ? 5 : 0)}
      fill={props.fill ?? "var(--positive)"}
    />
  );
}

function TrendTooltip({
  active,
  payload,
  label,
}: Partial<TooltipContentProps>) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload as TrendRow | undefined;
  if (!row) return null;
  const date = new Date(`${String(label ?? row.date)}T00:00:00Z`);
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{tooltipDate.format(date)} · UTC</p>
      <div className={styles.tooltipGrid}>
        <div className={styles.tooltipRow}>
          <span className={styles.tooltipKey}>
            <i
              className={styles.tooltipDot}
              style={{ "--tooltip-tone": "var(--chart)" } as CSSProperties}
            />
            Total
          </span>
          <strong>{row.total}</strong>
        </div>
        <div className={styles.tooltipRow}>
          <span className={styles.tooltipKey}>
            <i
              className={styles.tooltipDot}
              style={{ "--tooltip-tone": "var(--positive)" } as CSSProperties}
            />
            Approved
          </span>
          <strong>{row.approved}</strong>
        </div>
        <div className={styles.tooltipRow}>
          <span className={styles.tooltipKey}>
            <i
              className={styles.tooltipDot}
              style={{ "--tooltip-tone": "var(--warning)" } as CSSProperties}
            />
            Needs review
          </span>
          <strong>{row.review}</strong>
        </div>
        <div className={styles.tooltipRow}>
          <span className={styles.tooltipKey}>
            <i
              className={styles.tooltipDot}
              style={{ "--tooltip-tone": "var(--negative)" } as CSSProperties}
            />
            Blocked
          </span>
          <strong>{row.blocked}</strong>
        </div>
      </div>
    </div>
  );
}

export function TrendChart({
  data,
  label,
  breakdown = false,
  grouped = false,
}: {
  data: TrendRow[];
  label: string;
  breakdown?: boolean;
  grouped?: boolean;
}) {
  const [mode, setMode] = useState<ChartMode>(breakdown ? "outcomes" : "total");
  const reduceMotion = usePrefersReducedMotion();
  const gradientId = `trend-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  if (!data.length)
    return <p className="chart-fallback">No trend data is available.</p>;

  const common = {
    data,
    margin: { top: 10, right: 12, bottom: 0, left: -8 },
    accessibilityLayer: true,
  };
  const axes = (
    <>
      <CartesianGrid
        stroke="var(--grid)"
        strokeDasharray="3 7"
        vertical={false}
      />
      <XAxis
        dataKey="date"
        tickFormatter={(value: string) => value.slice(5).replace("-", "/")}
        axisLine={false}
        tickLine={false}
        tick={{ fill: "var(--muted-foreground)", fontSize: 13 }}
        tickMargin={9}
        minTickGap={22}
      />
      <YAxis
        allowDecimals={false}
        axisLine={false}
        tickLine={false}
        tick={{ fill: "var(--muted-foreground)", fontSize: 13 }}
        tickFormatter={(value: number) =>
          Math.abs(value) >= 1000
            ? `${(value / 1000).toLocaleString("en-US", {
                maximumFractionDigits: 1,
              })}k`
            : String(value)
        }
        width={44}
      />
      <Tooltip
        cursor={
          mode === "total"
            ? {
                stroke: "var(--chart)",
                strokeWidth: 1.5,
                strokeDasharray: "4 6",
                strokeOpacity: 0.55,
              }
            : { fill: "var(--muted)", opacity: 0.65 }
        }
        content={(props) => <TrendTooltip {...props} />}
        wrapperStyle={{ outline: "none", zIndex: 10 }}
        animationDuration={140}
      />
    </>
  );

  return (
    <div className={styles.chartShell}>
      <div className={styles.chartTopline}>
        <div
          className={styles.modeSwitch}
          role="group"
          aria-label="Trend chart view"
        >
          <span
            className={styles.modeThumb}
            data-mode={mode}
            aria-hidden="true"
          />
          <button
            type="button"
            className={styles.modeButton}
            aria-pressed={mode === "total"}
            onClick={() => setMode("total")}
          >
            Total volume
          </button>
          <button
            type="button"
            className={styles.modeButton}
            aria-pressed={mode === "outcomes"}
            onClick={() => setMode("outcomes")}
          >
            Outcome mix
          </button>
        </div>
        {mode === "total" ? (
          <span className={styles.chartHint}>Hover for daily detail</span>
        ) : (
          <span className={styles.legend} aria-label="Outcome colors">
            <span data-tone="positive">
              <i />
              Approved
            </span>
            <span data-tone="warning">
              <i />
              Review
            </span>
            <span data-tone="negative">
              <i />
              Blocked
            </span>
          </span>
        )}
      </div>
      <div key={mode} className={styles.plotWrap}>
        <div className={styles.plot} role="img" aria-label={label}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            {mode === "total" ? (
              <AreaChart {...common}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor="var(--chart)"
                      stopOpacity={0.34}
                    />
                    <stop
                      offset="68%"
                      stopColor="var(--chart)"
                      stopOpacity={0.08}
                    />
                    <stop
                      offset="100%"
                      stopColor="var(--chart)"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                {axes}
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Submissions"
                  stroke="var(--chart)"
                  strokeWidth={3}
                  strokeLinecap="round"
                  fill={`url(#${gradientId})`}
                  dot={false}
                  activeDot={{
                    r: 5,
                    strokeWidth: 3,
                    stroke: "var(--surface-solid)",
                    fill: "var(--chart)",
                  }}
                  isAnimationActive={!reduceMotion}
                  animationDuration={950}
                  animationEasing="ease-out"
                  animationBegin={60}
                />
              </AreaChart>
            ) : (
              <BarChart {...common} barCategoryGap="24%">
                {axes}
                <Bar
                  dataKey="approved"
                  name="Approved"
                  stackId={grouped ? undefined : "outcome"}
                  maxBarSize={26}
                  fill="var(--positive)"
                  radius={grouped ? [5, 5, 0, 0] : undefined}
                  shape={grouped ? undefined : <StackedBarShape />}
                  isAnimationActive={!reduceMotion}
                  animationDuration={820}
                  animationEasing="ease-out"
                  animationBegin={40}
                />
                <Bar
                  dataKey="review"
                  name="Needs review"
                  stackId={grouped ? undefined : "outcome"}
                  maxBarSize={26}
                  fill="var(--warning)"
                  radius={grouped ? [5, 5, 0, 0] : undefined}
                  shape={grouped ? undefined : <StackedBarShape />}
                  isAnimationActive={!reduceMotion}
                  animationDuration={820}
                  animationEasing="ease-out"
                  animationBegin={130}
                />
                <Bar
                  dataKey="blocked"
                  name="Blocked"
                  stackId={grouped ? undefined : "outcome"}
                  maxBarSize={26}
                  fill="var(--negative)"
                  radius={grouped ? [5, 5, 0, 0] : undefined}
                  shape={grouped ? undefined : <StackedBarShape />}
                  isAnimationActive={!reduceMotion}
                  animationDuration={820}
                  animationEasing="ease-out"
                  animationBegin={220}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>
      <details className={`chart-data small muted ${styles.dataDetails}`}>
        <summary>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
          View chart data
        </summary>
        <div className={`table-wrap ${styles.dataTableWrap}`}>
          <table className="data-table">
            <caption className="sr-only">{label}</caption>
            <thead>
              <tr>
                <th scope="col">Date (UTC)</th>
                <th scope="col">Total</th>
                <th scope="col">Approved</th>
                <th scope="col">Needs review</th>
                <th scope="col">Blocked</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.date}>
                  <th scope="row">{row.date}</th>
                  <td>{row.total}</td>
                  <td>{row.approved}</td>
                  <td>{row.review}</td>
                  <td>{row.blocked}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

export function CategoryChart({ rows }: { rows: CategoryRow[] }) {
  const maximum = Math.max(1, ...rows.map((row) => row.count));
  return (
    <div className={styles.categoryBars}>
      {rows.map((row, index) => (
        <div
          key={row.category}
          className={styles.categoryRow}
          style={
            {
              "--i": index,
              "--bar": `${(row.count / maximum) * 100}%`,
            } as CSSProperties
          }
        >
          <div className={styles.categoryHeading}>
            <span className={styles.categoryLabel}>
              <i className={styles.categoryMarker} aria-hidden="true" />
              {categoryLabels[row.category]}
            </span>
            <span
              className={styles.categoryCount}
              data-zero={row.count === 0 ? "true" : undefined}
            >
              <strong>{row.count}</strong> {row.count === 1 ? "flag" : "flags"}
            </span>
          </div>
          <div className={styles.categoryTrack} aria-hidden="true">
            <span className={styles.categoryFill} />
          </div>
        </div>
      ))}
    </div>
  );
}
