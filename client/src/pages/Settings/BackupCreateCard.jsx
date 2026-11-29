import React, { useMemo, useState } from "react";

/**
 * Pick collections and start a manual backup.
 * `selected` is ["all"] or a list of collection names.
 */
const BackupCreateCard = ({ collections, selected, onChange, onStart, starting, running, busy, percent }) => {
  const [search, setSearch] = useState("");
  const allSelected = selected.includes("all");

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? collections.filter((c) => c.toLowerCase().includes(q)) : collections;
  }, [collections, search]);

  const isChecked = (name) => allSelected || selected.includes(name);

  const toggle = (name) => {
    // Leaving "all" mode: start from every collection except this one
    const current = allSelected ? collections : selected;
    const next = current.includes(name) ? current.filter((c) => c !== name) : [...current, name];
    onChange(next.length === collections.length ? ["all"] : next);
  };

  const count = allSelected ? collections.length : selected.length;
  const blockedByOther = busy && !running;
  const disabled = starting || running || !!busy || count === 0;

  return (
    <div className="card card-outline card-primary h-100 mb-0">
      <div className="card-header">
        <h3 className="card-title mb-0">
          <i className="fas fa-plus-circle mr-2 text-primary"></i>Create Backup
        </h3>
      </div>

      <div className="card-body d-flex flex-column">
        {/* Mode: all vs custom */}
        <div className="btn-group btn-group-sm d-flex mb-3" role="group" aria-label="Backup scope">
          <button
            type="button"
            className={`btn w-50 ${allSelected ? "btn-primary" : "btn-outline-primary"}`}
            onClick={() => onChange(["all"])}
            disabled={running}
          >
            <i className="fas fa-layer-group mr-1"></i> All collections
          </button>
          <button
            type="button"
            className={`btn w-50 ${!allSelected ? "btn-primary" : "btn-outline-primary"}`}
            onClick={() => allSelected && onChange([])}
            disabled={running}
          >
            <i className="fas fa-check-square mr-1"></i> Choose…
          </button>
        </div>

        {allSelected ? (
          <div className="text-muted small mb-3">
            Every collection in the database will be backed up ({collections.length} total).
          </div>
        ) : (
          <>
            <div className="d-flex align-items-center mb-2">
              <div className="input-group input-group-sm flex-grow-1 mr-2">
                <div className="input-group-prepend">
                  <span className="input-group-text">
                    <i className="fas fa-search"></i>
                  </span>
                </div>
                <input
                  type="search"
                  className="form-control"
                  placeholder="Filter collections"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Filter collections"
                />
              </div>
              <button
                type="button"
                className="btn btn-sm btn-link text-nowrap px-1"
                onClick={() => onChange(["all"])}
              >
                Select all
              </button>
              <button type="button" className="btn btn-sm btn-link text-nowrap px-1" onClick={() => onChange([])}>
                Clear
              </button>
            </div>

            <div className="border rounded p-2 mb-3" style={{ maxHeight: 260, overflowY: "auto" }}>
              {visible.length === 0 ? (
                <p className="text-muted small mb-0 text-center py-2">No collections match "{search}".</p>
              ) : (
                <div className="row no-gutters pl-3">
                  {visible.map((name) => (
                    <div key={name} className="col-12 col-sm-6">
                      <div className="custom-control custom-checkbox py-1">
                        <input
                          type="checkbox"
                          className="custom-control-input"
                          id={`bk-${name}`}
                          checked={isChecked(name)}
                          onChange={() => toggle(name)}
                          disabled={running}
                        />
                        <label className="custom-control-label text-break" htmlFor={`bk-${name}`}>
                          {name}
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        <div className="mt-auto">
          <div className="d-flex justify-content-between small text-muted mb-2">
            <span>
              <strong className="text-body">{count}</strong> of {collections.length} selected
            </span>
            <span>Saved on the server</span>
          </div>
          <button className="btn btn-primary btn-block" onClick={onStart} disabled={disabled}>
            <i className={`fas ${starting || running ? "fa-spinner fa-spin" : "fa-database"} mr-2`}></i>
            {starting ? "Starting…" : running ? `Backing up… ${percent}%` : "Start Backup"}
          </button>
          {blockedByOther && (
            <small className="d-block text-muted text-center mt-2">
              A {busy} is running. Try again when it finishes.
            </small>
          )}
          {count === 0 && !running && (
            <small className="d-block text-danger text-center mt-2">Select at least one collection.</small>
          )}
        </div>
      </div>
    </div>
  );
};

export default BackupCreateCard;
