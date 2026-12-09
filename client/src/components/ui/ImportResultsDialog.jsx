import React, { useMemo, useState } from "react";
import { Modal, Button } from "react-bootstrap";
import CopyToClipboardButton from "../CopyToClipboardButton";

const TONE_ORDER = ["danger", "warning", "info", "success", "secondary"];

/**
 * What happened to each order in an import.
 * results: { title, rows: [{ id, reason, tone }] } or null (closed)
 */
const ImportResultsDialog = ({ results, onClose }) => {
  const [filter, setFilter] = useState(null); // reason, or null for all
  const rows = useMemo(() => results?.rows || [], [results]);

  // One chip per outcome, problems first
  const groups = useMemo(() => {
    const map = new Map();
    rows.forEach((r) => {
      const g = map.get(r.reason) || { reason: r.reason, tone: r.tone, count: 0 };
      g.count += 1;
      map.set(r.reason, g);
    });
    return [...map.values()].sort((a, b) => TONE_ORDER.indexOf(a.tone) - TONE_ORDER.indexOf(b.tone));
  }, [rows]);

  const visible = filter ? rows.filter((r) => r.reason === filter) : rows;
  const close = () => {
    setFilter(null);
    onClose();
  };

  return (
    <Modal show={!!results} onHide={close} size="lg" fullscreen="sm-down" scrollable centered aria-labelledby="import-results-title">
      <Modal.Header closeButton>
        <Modal.Title as="h2" className="fs-5" id="import-results-title">
          {results?.title}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="d-flex flex-wrap gap-2 mb-3" role="group" aria-label="Filter by result">
          <button
            type="button"
            className={`btn btn-sm rounded-pill ${filter ? "btn-outline-secondary" : "btn-secondary"}`}
            aria-pressed={!filter}
            onClick={() => setFilter(null)}
          >
            All <span className="tabular-nums">{rows.length}</span>
          </button>
          {groups.map((g) => (
            <button
              key={g.reason}
              type="button"
              className={`btn btn-sm rounded-pill ${filter === g.reason ? `btn-${g.tone}` : `btn-outline-${g.tone}`}`}
              aria-pressed={filter === g.reason}
              onClick={() => setFilter(filter === g.reason ? null : g.reason)}
            >
              {g.reason} <span className="tabular-nums">{g.count}</span>
            </button>
          ))}
        </div>

        <div className="table-responsive border rounded">
          <table className="table table-sm align-middle mb-0">
            <caption className="visually-hidden">Import results</caption>
            <thead>
              <tr>
                <th scope="col" className="text-end" style={{ width: 48 }}>
                  #
                </th>
                <th scope="col">Order ID</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r, i) => (
                <tr key={`${r.id}-${i}`}>
                  <td className="text-end text-body-secondary tabular-nums">{i + 1}</td>
                  <td>
                    <span className="d-inline-flex align-items-center gap-1">
                      <span className="font-monospace small">{r.id || "—"}</span>
                      {r.id && <CopyToClipboardButton text={r.id} tooltip="Copy order ID" />}
                    </span>
                  </td>
                  <td>
                    <span className={`badge rounded-pill status-badge bg-${r.tone}-subtle text-${r.tone}-emphasis`}>{r.reason}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="primary" onClick={close}>
          Done
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ImportResultsDialog;
