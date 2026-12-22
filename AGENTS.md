# Project coding rules

- Keep Java, JSX, JavaScript, CSS, and configuration formatted; never compress source into one-line files.
- Java: use explicit imports, constructor injection, typed response records, try-with-resources, and validation at the service boundary. Keep controllers thin.
- React: use focused components, pure data helpers, accessible controls, stable row keys, and explicit loading/error/empty states.
- Dashboard service/date filters apply on submit and use inclusive date bounds. Table column filters and sorting affect only table rows and table totals.
- Preserve null latency and reported negative costs. Never present an average of p95 readings as an overall percentile.
- Run backend tests, frontend lint, formatting checks, and production build after relevant changes.
- Keep the assignment simple: JSON storage, no authentication, database, or unnecessary service layers.
