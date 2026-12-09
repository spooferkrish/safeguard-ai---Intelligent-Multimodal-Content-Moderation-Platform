"use client";

import Link from "next/link";
import { useState } from "react";

import { OutcomeBadge } from "@/components/moderation/evidence";
import { useWorkspace } from "@/components/preview/provider";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import {
  categories,
  categoryLabels,
  outcomeLabels,
  outcomes,
  type Category,
  type Outcome,
} from "@/lib/preview/schema";
import { displayDate, filterSubmissions } from "@/lib/preview/selectors";

const blank = {
  search: "",
  outcome: "" as Outcome | "",
  type: "" as "" | "text" | "image",
  category: "" as Category | "",
  start: "",
  end: "",
};

export function SubmissionHistory() {
  const { workspace } = useWorkspace();
  const [filters, setFilters] = useState(blank);
  const [page, setPage] = useState(1);
  const rows = filterSubmissions(workspace.submissions, filters).sort((a, b) =>
    b.submittedAt.localeCompare(a.submittedAt),
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / 6));
  const currentPage = Math.min(page, pageCount);
  const shown = rows.slice((currentPage - 1) * 6, currentPage * 6);
  function change<K extends keyof typeof blank>(
    key: K,
    value: (typeof blank)[K],
  ) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setPage(1);
  }
  return (
    <>
      <PageHeading
        title="Submission history"
        description="Trace each sample decision back to its original content."
      >
        <Link className="button button-primary" href="/moderation/text">
          Prepare text
        </Link>
      </PageHeading>
      <section className="glass panel">
        <div className="toolbar">
          <div className="field search-field">
            <label htmlFor="history-search">Search submissions</label>
            <input
              id="history-search"
              className="input"
              value={filters.search}
              placeholder="Search title, content or ID"
              onChange={(event) => change("search", event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="history-status">Outcome</label>
            <select
              id="history-status"
              className="select"
              value={filters.outcome}
              onChange={(event) =>
                change("outcome", event.target.value as Outcome | "")
              }
            >
              <option value="">All outcomes</option>
              {outcomes.map((outcome) => (
                <option key={outcome} value={outcome}>
                  {outcomeLabels[outcome]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="history-type">Content type</label>
            <select
              id="history-type"
              className="select"
              value={filters.type}
              onChange={(event) =>
                change("type", event.target.value as typeof filters.type)
              }
            >
              <option value="">All types</option>
              <option value="text">Text</option>
              <option value="image">Image</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="history-category">Category</label>
            <select
              id="history-category"
              className="select"
              value={filters.category}
              onChange={(event) =>
                change("category", event.target.value as Category | "")
              }
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {categoryLabels[category]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="toolbar">
          <div className="field">
            <label htmlFor="history-start">From (UTC)</label>
            <input
              type="date"
              className="input"
              id="history-start"
              value={filters.start}
              onChange={(event) => change("start", event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="history-end">To (UTC)</label>
            <input
              type="date"
              className="input"
              id="history-end"
              value={filters.end}
              onChange={(event) => change("end", event.target.value)}
            />
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              setFilters(blank);
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        </div>
        {shown.length ? (
          <div className="table-wrap">
            <table className="data-table responsive-table">
              <caption className="sr-only">
                Filtered sample submission history
              </caption>
              <thead>
                <tr>
                  <th scope="col">Submission</th>
                  <th scope="col">Outcome</th>
                  <th scope="col">Type</th>
                  <th scope="col">Submitted (UTC)</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link
                        className="cell-title"
                        href={`/submissions/${item.id}`}
                      >
                        {item.title}
                      </Link>
                      <span className="cell-meta">{item.id}</span>
                    </td>
                    <td>
                      <OutcomeBadge outcome={item.outcome} />
                    </td>
                    <td>{item.type === "text" ? "Text" : "Image"}</td>
                    <td>
                      <time dateTime={item.submittedAt}>
                        {displayDate(item.submittedAt)}
                      </time>
                    </td>
                    <td className="align-right">
                      <Link
                        className="text-link"
                        href={`/submissions/${item.id}`}
                      >
                        View result
                        <span className="sr-only"> for {item.id}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No matching submissions"
            description="Try another search or clear your filters."
          >
            <Button
              variant="secondary"
              onClick={() => {
                setFilters(blank);
                setPage(1);
              }}
            >
              Show all samples
            </Button>
          </EmptyState>
        )}
        <div className="pagination">
          <span>
            {rows.length
              ? `${(currentPage - 1) * 6 + 1}–${Math.min(currentPage * 6, rows.length)} of ${rows.length} sample submissions`
              : "0 sample submissions"}
          </span>
          <div className="row">
            <Button
              variant="secondary"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Previous
            </Button>
            <span>
              Page {currentPage} of {pageCount}
            </span>
            <Button
              variant="secondary"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
