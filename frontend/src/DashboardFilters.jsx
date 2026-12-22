const EMPTY_FILTERS = { service: "", from: "", to: "" };

export default function DashboardFilters({
  services,
  draft,
  setDraft,
  apply,
  reset,
}) {
  const invalid = Boolean(draft.from && draft.to && draft.from > draft.to);
  function update(field, value) {
    setDraft((current) => ({ ...current, [field]: value }));
  }
  return (
    <form
      className="filters"
      onSubmit={(event) => {
        event.preventDefault();
        if (!invalid) apply();
      }}
    >
      <label>
        Service
        <select
          value={draft.service}
          onChange={(event) => update("service", event.target.value)}
        >
          <option value="">All services</option>
          {services.map((service) => (
            <option key={service}>{service}</option>
          ))}
        </select>
      </label>
      <label>
        From (inclusive)
        <input
          type="date"
          value={draft.from}
          max={draft.to || undefined}
          onChange={(event) => update("from", event.target.value)}
        />
      </label>
      <label>
        To (inclusive)
        <input
          type="date"
          value={draft.to}
          min={draft.from || undefined}
          onChange={(event) => update("to", event.target.value)}
        />
      </label>
      <button className="primary" type="submit" disabled={invalid}>
        Apply filters
      </button>
      <button type="button" onClick={() => reset(EMPTY_FILTERS)}>
        Reset filters
      </button>
      {invalid && (
        <p className="error" role="alert">
          The end date must be on or after the start date.
        </p>
      )}
    </form>
  );
}
