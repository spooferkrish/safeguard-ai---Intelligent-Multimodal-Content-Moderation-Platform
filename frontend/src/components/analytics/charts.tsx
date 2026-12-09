"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { categoryLabels, type Submission } from "@/lib/preview/schema";
import { categoryDistribution, moderationTrend } from "@/lib/preview/selectors";

export function TrendChart({
  submissions,
  start,
  end,
  breakdown = false,
  grouped = false,
}: {
  submissions: Submission[];
  start: string;
  end: string;
  breakdown?: boolean;
  grouped?: boolean;
}) {
  const data = moderationTrend(submissions, start, end);
  if (!data.length)
    return (
      <p className="chart-fallback">
        Choose an ordered date range within one year.
      </p>
    );
  const common = {
    data,
    margin: { top: 10, right: 12, bottom: 0, left: -28 },
    accessibilityLayer: true,
  };
  const axes = (
    <>
      <CartesianGrid stroke="var(--grid)" vertical={false} />
      <XAxis
        dataKey="date"
        tickFormatter={(value: string) => value.slice(5).replace("-", "/")}
        axisLine={false}
        tickLine={false}
        tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
        minTickGap={12}
      />
      <YAxis
        allowDecimals={false}
        axisLine={false}
        tickLine={false}
        tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
      />
      <Tooltip
        contentStyle={{
          background: "var(--surface-solid)",
          color: "var(--foreground)",
          border: "1px solid var(--control)",
          borderRadius: 12,
        }}
        cursor={false}
      />
    </>
  );
  return (
    <div>
      <div
        className="chart-box"
        role="img"
        aria-label={
          breakdown
            ? "Sample approved, blocked and review submissions by day"
            : "Sample submission count by day"
        }
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          {breakdown ? (
            <BarChart {...common}>
              {axes}
              <Bar
                dataKey="approved"
                name="Approved"
                stackId={grouped ? undefined : "outcome"}
                radius={grouped ? [4, 4, 0, 0] : 0}
                fill="var(--positive)"
                isAnimationActive={false}
              />
              <Bar
                dataKey="review"
                name="Needs review"
                stackId={grouped ? undefined : "outcome"}
                radius={grouped ? [4, 4, 0, 0] : 0}
                fill="var(--warning)"
                isAnimationActive={false}
              />
              <Bar
                dataKey="blocked"
                name="Blocked"
                stackId={grouped ? undefined : "outcome"}
                radius={grouped ? [4, 4, 0, 0] : 0}
                fill="var(--negative)"
                isAnimationActive={false}
              />
            </BarChart>
          ) : (
            <LineChart {...common}>
              {axes}
              <Line
                dataKey="total"
                name="Submissions"
                type="linear"
                stroke="var(--chart)"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 4 }}
                isAnimationActive={false}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      <details className="chart-data small muted">
        <summary>View chart data</summary>
        <div className="table-wrap">
          <table className="data-table">
            <caption className="sr-only">
              Sample submissions by date, in UTC
            </caption>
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

export function CategoryChart({ submissions }: { submissions: Submission[] }) {
  const rows = categoryDistribution(submissions);
  const maximum = Math.max(1, ...rows.map((row) => row.count));
  return (
    <div className="chart-bars">
      {rows.map((row) => (
        <div key={row.category}>
          <div className="chart-bar-heading">
            <span>{categoryLabels[row.category]}</span>
            <span className="number">
              {row.count} {row.count === 1 ? "flag" : "flags"}
            </span>
          </div>
          <div className="chart-bar-track" aria-hidden="true">
            <span style={{ width: `${(row.count / maximum) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}
