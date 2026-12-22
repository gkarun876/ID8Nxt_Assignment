import assert from "node:assert/strict";
import test from "node:test";
import { dailyReadings, deterioration, tableRows } from "./usageData.js";

test("chart aggregation retains both inclusive boundary dates", () => {
  const rows = [
    { date: "2026-10-01", requests: 100, errors: 1, p95_ms: null },
    { date: "2026-10-02", requests: 200, errors: 3, p95_ms: 80 },
  ];
  const days = dailyReadings(rows);
  assert.deepEqual(
    days.map((day) => day.date),
    ["2026-10-01", "2026-10-02"],
  );
  assert.equal(days[0].p95, null);
  assert.equal(days[1].errorRate, 1.5);
});

test("table filtering and numeric sorting do not mutate dashboard records", () => {
  const records = [
    { service: "search", requests: 20 },
    { service: "search", requests: 100 },
    { service: "ledger", requests: 5 },
  ];
  const rows = tableRows(
    records,
    { service: "search" },
    { key: "requests", direction: "desc" },
  );
  assert.deepEqual(
    rows.map((row) => row.requests),
    [100, 20],
  );
  assert.equal(records.length, 3);
  assert.equal(records[0].requests, 20);
});

test("deterioration identifies an increase across two complete weeks", () => {
  const rows = Array.from({ length: 14 }, (_, index) => ({
    date: `2026-10-${String(index + 1).padStart(2, "0")}`,
    service: "search",
    p95_ms: index < 7 ? 100 : 150,
  }));
  assert.equal(deterioration(rows).change, 0.5);
  assert.equal(deterioration(rows.slice(0, 7)), null);
});

test("column searches match displayed numeric values and ignore surrounding whitespace", () => {
  const records = [
    {
      service: "search",
      requests: 12000,
      errors: 100,
      p95_ms: 86,
      cost_usd: -130.28,
    },
  ];
  const filters = {
    service: " Search ",
    requests: "12,000",
    p95_ms: "86.00",
    cost_usd: "-$130.28",
  };
  assert.equal(
    tableRows(records, filters, { key: "date", direction: "asc" }).length,
    1,
  );
});
