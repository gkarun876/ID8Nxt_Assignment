import { formatCount, formatCurrency, formatDecimal } from "./displayFormat.js";

export const columns = [
  { key: "date", label: "Date" },
  { key: "service", label: "Service" },
  { key: "region", label: "Region" },
  { key: "requests", label: "Requests", numeric: true },
  { key: "errors", label: "Errors", numeric: true },
  { key: "p95_ms", label: "p95 latency (ms)", numeric: true },
  { key: "cost_usd", label: "Cost (USD)", numeric: true },
];

export function dailyReadings(records) {
  const days = new Map();
  for (const row of records) {
    const day = days.get(row.date) ?? {
      date: row.date,
      requests: 0,
      errors: 0,
      latencies: [],
    };
    day.requests += row.requests;
    day.errors += row.errors;
    if (row.p95_ms != null) day.latencies.push(row.p95_ms);
    days.set(row.date, day);
  }
  return [...days.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((day) => ({
      date: day.date,
      requests: day.requests,
      errorRate: day.requests ? (100 * day.errors) / day.requests : 0,
      p95: mean(day.latencies),
    }));
}

export function mean(values) {
  return values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : null;
}

export function deterioration(records) {
  const dates = [...new Set(records.map((row) => row.date))].sort();
  if (dates.length < 14) return null;
  const end = Date.parse(`${dates.at(-1)}T00:00:00Z`);
  const dayMs = 86400000;
  const candidates = [...new Set(records.map((row) => row.service))]
    .map((service) => {
      const rows = records.filter(
        (row) => row.service === service && row.p95_ms != null,
      );
      const window = (min, max) =>
        rows.filter((row) => {
          const age = (end - Date.parse(`${row.date}T00:00:00Z`)) / dayMs;
          return age >= min && age <= max;
        });
      const recent = window(0, 6);
      const previous = window(7, 13);
      if (
        new Set(recent.map((row) => row.date)).size < 5 ||
        new Set(previous.map((row) => row.date)).size < 5
      )
        return null;
      const before = mean(previous.map((row) => row.p95_ms));
      const now = mean(recent.map((row) => row.p95_ms));
      return before > 0
        ? { service, before, now, change: (now - before) / before }
        : null;
    })
    .filter((candidate) => candidate && candidate.change >= 0.2);
  return candidates.sort((a, b) => b.change - a.change)[0] ?? null;
}

export function tableRows(records, filters, sort) {
  const rows = records.filter((row) =>
    columns.every((column) => {
      const query = (filters[column.key] ?? "").trim().toLowerCase();
      const value = row[column.key];
      const raw = String(value ?? "").toLowerCase();
      let displayed = raw;
      if (column.key === "cost_usd") displayed = formatCurrency(value);
      else if (column.key === "p95_ms") displayed = formatDecimal(value);
      else if (column.numeric) displayed = formatCount(value);
      return raw.includes(query) || displayed.toLowerCase().includes(query);
    }),
  );
  const direction = sort.direction === "asc" ? 1 : -1;
  return rows.sort((a, b) => {
    const left = a[sort.key];
    const right = b[sort.key];
    if (left == null) return right == null ? 0 : 1;
    if (right == null) return -1;
    const comparison =
      typeof left === "number"
        ? left - right
        : String(left).localeCompare(String(right));
    return direction * comparison;
  });
}
