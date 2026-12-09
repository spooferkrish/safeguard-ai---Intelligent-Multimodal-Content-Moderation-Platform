import {
  categories,
  severityLevels,
  type Category,
  type Outcome,
  type Submission,
} from "./schema";

export function submissionTotals(submissions: Submission[]) {
  const result = {
    total: submissions.length,
    approved: 0,
    blocked: 0,
    review: 0,
  };
  for (const item of submissions) result[item.outcome]++;
  return result;
}

export function filterSubmissions(
  submissions: Submission[],
  filters: {
    search?: string;
    outcome?: Outcome | "";
    type?: "text" | "image" | "";
    category?: Category | "";
    start?: string;
    end?: string;
  } = {},
) {
  const search = (filters.search ?? "").trim().toLowerCase();
  return submissions.filter(
    (item) =>
      (!search ||
        `${item.id} ${item.title} ${item.content}`
          .toLowerCase()
          .includes(search)) &&
      (!filters.outcome || item.outcome === filters.outcome) &&
      (!filters.type || item.type === filters.type) &&
      (!filters.category || item.severities[filters.category] !== "none") &&
      (!filters.start || item.submittedAt.slice(0, 10) >= filters.start) &&
      (!filters.end || item.submittedAt.slice(0, 10) <= filters.end),
  );
}

export function categoryDistribution(submissions: Submission[]) {
  return categories.map((category) => ({
    category,
    count: submissions.filter((item) => item.severities[category] !== "none")
      .length,
  }));
}

export function moderationTrend(
  submissions: Submission[],
  start: string,
  end: string,
) {
  const rows: {
    date: string;
    total: number;
    approved: number;
    blocked: number;
    review: number;
  }[] = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  if (
    !Number.isFinite(cursor.getTime()) ||
    !Number.isFinite(last.getTime()) ||
    cursor > last
  )
    return rows;
  // The preview range is bounded to keep malformed date input from creating huge charts.
  for (
    let day = 0;
    cursor <= last && day < 366;
    day++, cursor.setUTCDate(cursor.getUTCDate() + 1)
  ) {
    const date = cursor.toISOString().slice(0, 10);
    rows.push({
      date,
      ...submissionTotals(
        submissions.filter((item) => item.submittedAt.startsWith(date)),
      ),
    });
  }
  return rows;
}

export function highestSeverity(submission: Submission) {
  return severityLevels[
    Math.max(
      ...Object.values(submission.severities).map((value) =>
        severityLevels.indexOf(value),
      ),
    )
  ];
}

export function displayDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}
