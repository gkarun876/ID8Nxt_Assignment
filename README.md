# Service Usage Dashboard

A dashboard for reviewing 30 days of usage across eight software services. Built with Java 21, Spring Boot, React, Vite, and Recharts. The supplied JSON is bundled with the application; no database or credentials are required.

## Run

On Windows, install JDK 21 or later and Node.js 22.12 or later. From the repository root:

```powershell
.\run.cmd
```

The launcher installs dependencies, builds the frontend and backend, runs the backend tests, and starts Spring Boot. It downloads Maven if needed. Internet access is required for the first run.

Once the API is ready, the launcher prints the dashboard URL and opens it in your default browser. The default port is 8080; if another application uses it, the launcher selects the next available port. To choose a starting port:

```powershell
.\run.cmd -Port 9090
```

Press **Ctrl+C** to stop the application. Running the launcher again restarts an existing server from this checkout.

## Using the dashboard

- Select a service and an optional date range, then click **Apply filters**. Both dates are inclusive. Metrics, charts, notes, and region counts use the selected records.
- Search individual table columns and click column headings to sort. These controls affect the table only.
- The table shows 10 rows per page. Totals include all matching rows across pages.
- **Reset table filters** clears column searches, restores the default sort, and returns to page one.
- **Reset filters** restores the full dashboard selection and resets the table controls.

## Metrics and insights

| Metric | Calculation | Decision it supports |
| --- | --- | --- |
| Total requests | Sum of selected request counts | Understand traffic volume |
| Error rate | Total errors / total requests × 100 | Identify reliability problems |
| Latest mean service p95 | Mean of available service p95 readings on the latest selected date | Spot elevated latency and investigate a service |

Selections without traffic show a dash for error rate. Missing latency is shown as a dash. Percentages, latency, and currency display two decimal places; calculations retain their precision. The mean of service p95 readings is not an overall request percentile.

The automatic latency callout compares each service's latest seven calendar days with the previous seven. It requires at least five valid measurement dates in each window and flags a mean p95 increase of at least 20%.

## Data handling

Source: [service-usage.json](https://hiring.id8devhub.com/datasets/service-usage.json).

The file contains 241 raw rows across 30 dates, from October 1 through October 30, 2026, and four regions. Cleaning leaves 240 rows across eight normalized service names.

- Removed the exact duplicate payments reading on October 12.
- Normalized `Payments-API` to `payments-api`. The conflicting readings on October 19 remain visible and are flagged; the service identity is not guessed.
- Preserved the two null latency readings and excluded them from latency means.
- Preserved the reported negative search cost of `-$130.28` on October 9.
- Scoped data-quality notes to the selected service and dates.

Backend currency totals use `BigDecimal`; table currency totals use integer cents. Column searches accept raw values and displayed values such as `12,000`, `86.00`, and `-$130.28`.

## API

```http
GET /api/usage?service=search&from=2026-10-01&to=2026-10-30
```

All three parameters are optional. Dates include both endpoints. Malformed dates and reversed ranges return HTTP 400. The response contains selected records, summary metrics, service options, selected regions, and data-quality notes.

## Tests and checks

There are eight backend tests covering cleaning, aggregation, missing values, date boundaries, and API validation, plus four frontend data tests covering chart aggregation, table search/sorting, and deterioration detection.

The launcher runs the backend tests. After dependencies are installed, run the frontend checks with:

```powershell
npm --prefix frontend test
npm --prefix frontend run lint
npm --prefix frontend run format:check
npm --prefix frontend run build
```

To run backend tests and formatting checks separately, use Maven on your PATH or the copy downloaded by the launcher:

```powershell
$maven = (Get-Command mvn.cmd -ErrorAction SilentlyContinue).Source
if (-not $maven) {
    $maven = Join-Path $env:LOCALAPPDATA 'service-usage-dashboard\apache-maven-3.9.11\bin\mvn.cmd'
}
& $maven test spotless:check
```
