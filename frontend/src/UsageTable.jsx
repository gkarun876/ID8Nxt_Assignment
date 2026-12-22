import { useMemo, useState } from "react";
import { columns, mean, tableRows } from "./usageData";

import { formatCount, formatCurrency, formatDecimal } from "./displayFormat";

export default function UsageTable({ records }) {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({});
  const [sort, setSort] = useState({ key: "date", direction: "desc" });
  const rows = useMemo(
    () => tableRows(records, filters, sort),
    [records, filters, sort],
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / 10));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * 10;
  const visibleRows = rows.slice(start, start + 10);

  const totals = rows.reduce(
    (sum, row) => ({
      requests: sum.requests + row.requests,
      errors: sum.errors + row.errors,
      costCents: sum.costCents + Math.round(row.cost_usd * 100),
    }),
    { requests: 0, errors: 0, costCents: 0 },
  );
  const latency = mean(
    rows.filter((row) => row.p95_ms != null).map((row) => row.p95_ms),
  );

  function toggleSort(key) {
    setPage(1);
    setSort((current) => ({
      key,
      direction:
        current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  }

  function sortLabel(key) {
    if (sort.key !== key) return "none";
    return sort.direction === "asc" ? "ascending" : "descending";
  }

  function sortArrow(key) {
    if (sort.key !== key) return "↕";
    return sort.direction === "asc" ? "↑" : "↓";
  }

  return (
    <section className="panel">
      <div className="panelhead">
        <div>
          <h2>Daily service readings</h2>
          <p>
            {rows.length} of {records.length} rows · Column searches and sorting
            affect this table only.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setPage(1);
            setFilters({});
            setSort({ key: "date", direction: "desc" });
          }}
        >
          Reset table filters
        </button>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} aria-sort={sortLabel(column.key)}>
                  <button type="button" onClick={() => toggleSort(column.key)}>
                    {column.label} {sortArrow(column.key)}
                  </button>
                </th>
              ))}
            </tr>
            <tr>
              {columns.map((column) => (
                <th key={column.key}>
                  <input
                    aria-label={`Search ${column.label}`}
                    placeholder="Search…"
                    value={filters[column.key] ?? ""}
                    onChange={(event) => {
                      setPage(1);
                      setFilters((current) => ({
                        ...current,
                        [column.key]: event.target.value,
                      }));
                    }}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr
                key={`${row.date}-${row.service}-${row.region}-${row.requests}`}
              >
                <td>{row.date}</td>
                <td>{row.service}</td>
                <td>{row.region}</td>
                <td>{formatCount(row.requests)}</td>
                <td>{formatCount(row.errors)}</td>
                <td>{formatDecimal(row.p95_ms)}</td>
                <td>{formatCurrency(row.cost_usd)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7}>No readings match the table filters.</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={3}>Filtered total / mean</th>
              <td>{formatCount(totals.requests)}</td>
              <td>{formatCount(totals.errors)}</td>
              <td>
                {latency == null ? "—" : `${formatDecimal(latency)} ms mean`}
              </td>
              <td>{formatCurrency(totals.costCents / 100)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <nav className="pagination" aria-label="Table pagination">
        <span>
          {rows.length === 0 ? 0 : start + 1}–
          {Math.min(start + 10, rows.length)} of {rows.length} rows · Totals
          include all filtered rows
        </span>
        <div>
          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() => setPage(currentPage - 1)}
          >
            Previous
          </button>
          <span aria-live="polite">
            Page {currentPage} of {pageCount}
          </span>
          <button
            type="button"
            disabled={currentPage === pageCount}
            onClick={() => setPage(currentPage + 1)}
          >
            Next
          </button>
        </div>
      </nav>
    </section>
  );
}
