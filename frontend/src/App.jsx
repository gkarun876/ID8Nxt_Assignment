import { useEffect, useState } from "react";
import DashboardFilters from "./DashboardFilters";
import UsageCharts from "./UsageCharts";
import UsageTable from "./UsageTable";
import { deterioration } from "./usageData";

import { formatCount, formatDecimal, formatPercent } from "./displayFormat";

const INITIAL_FILTERS = { service: "", from: "", to: "" };

export default function App() {
  const [tableReset, setTableReset] = useState(0);
  const [draft, setDraft] = useState(INITIAL_FILTERS);
  const [applied, setApplied] = useState(INITIAL_FILTERS);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams(
      Object.entries(applied).filter(([, value]) => value),
    );
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/usage?${query}`, {
          signal: controller.signal,
        });
        if (!response.ok)
          throw new Error("Unable to load service usage. Please try again.");
        const result = await response.json();
        if (!controller.signal.aborted) setData(result);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [applied]);

  const insight = data ? deterioration(data.records) : null;
  const summary = data?.summary;

  return (
    <main className="shell">
      <header>
        <div>
          <p className="eyebrow">OPERATIONS / DAILY REVIEW</p>
          <h1>Service usage</h1>
          <p className="caption">Reliability, latency and usage at a glance.</p>
        </div>
      </header>
      <DashboardFilters
        services={data?.services ?? []}
        draft={draft}
        setDraft={setDraft}
        apply={() => setApplied({ ...draft })}
        reset={(filters) => {
          setTableReset((current) => current + 1);
          setDraft(filters);
          setApplied({ ...filters });
        }}
      />
      {loading && <p role="status">Loading service usage…</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!loading && !error && data && (
        <>
          <p className="caption">
            Showing {applied.service || "all services"} ·{" "}
            {applied.from || "first available date"} through{" "}
            {applied.to || "last available date"}, inclusive ·{" "}
            {data.regions.length} regions
          </p>
          <section className="cards">
            <article>
              <span>Total requests</span>
              <strong>{formatCount(summary.requests)}</strong>
              <small>Selected service and dates</small>
            </article>
            <article>
              <span>Error rate</span>
              <strong>
                {formatPercent(
                  summary.errorRate == null ? null : summary.errorRate * 100,
                )}
              </strong>
              <small>{formatCount(summary.errors)} errors / requests</small>
            </article>
            <article>
              <span>Latest mean service p95</span>
              <strong>
                {summary.latestMeanP95Ms == null
                  ? "—"
                  : `${formatDecimal(summary.latestMeanP95Ms)} ms`}
              </strong>
              <small>{summary.latestDate ?? "No readings"}</small>
            </article>
          </section>
          {insight && (
            <aside className="alert">
              <b>Latency is rising: {insight.service}</b>
              <p>
                Mean p95 rose {formatPercent(insight.change * 100)} in the
                latest seven days versus the previous seven (
                {formatDecimal(insight.before)} → {formatDecimal(insight.now)}{" "}
                ms).
              </p>
            </aside>
          )}
          {data.dataNotes.length > 0 && (
            <aside className="notice">
              <b>Data notes for this selection</b>
              <ul>
                {data.dataNotes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </aside>
          )}
          <UsageCharts records={data.records} />
          <UsageTable key={tableReset} records={data.records} />
        </>
      )}
    </main>
  );
}
