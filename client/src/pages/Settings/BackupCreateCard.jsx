import React, { useMemo, useState } from "react";
import { Spinner } from "react-bootstrap";
import { LuDatabase, LuLayers, LuListChecks, LuSearch } from "react-icons/lu";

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
    <div className="card h-100 mb-0">
      <div className="card-header">
        <h2 className="fs-6 fw-semibold mb-0">
          Create backup
        </h2>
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
            <LuLayers className="me-1" aria-hidden="true" /> All collections
          </button>
          <button
            type="button"
            className={`btn w-50 ${!allSelected ? "btn-primary" : "btn-outline-primary"}`}
            onClick={() => allSelected && onChange([])}
            disabled={running}
          >
            <LuListChecks className="me-1" aria-hidden="true" /> Choose…
          </button>
        </div>

        {allSelected ? (
          <div className="text-body-secondary small mb-3">
            Every collection in the database will be backed up ({collections.length} total).
          </div>
        ) : (
          <>
            <div className="d-flex align-items-center mb-2">
              <div className="input-group input-group-sm flex-grow-1 me-2">
                                  <span className="input-group-text">
                    <LuSearch aria-hidden="true" />
                  </span>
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
                <p className="text-body-secondary small mb-0 text-center py-2">No collections match "{search}".</p>
              ) : (
                <div className="row g-0 ps-3">
                  {visible.map((name) => (
                    <div key={name} className="col-12 col-sm-6">
                      <div className="form-check py-1">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          id={`bk-${name}`}
                          checked={isChecked(name)}
                          onChange={() => toggle(name)}
                          disabled={running}
                        />
                        <label className="form-check-label text-break" htmlFor={`bk-${name}`}>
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
          <div className="d-flex justify-content-between small text-body-secondary mb-2">
            <span>
              <strong className="text-body">{count}</strong> of {collections.length} selected
            </span>
            <span>Saved on the server</span>
          </div>
          <button className="btn btn-primary w-100" onClick={onStart} disabled={disabled}>
            {starting || running ? <Spinner size="sm" className="me-2" aria-hidden="true" /> : <LuDatabase className="me-2" aria-hidden="true" />}
            {starting ? "Starting…" : running ? `Backing up… ${percent}%` : "Start backup"}
          </button>
          {blockedByOther && (
            <small className="d-block text-body-secondary text-center mt-2">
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
