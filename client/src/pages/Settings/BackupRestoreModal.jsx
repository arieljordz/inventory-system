import React, { useEffect, useRef, useState } from "react";
import { Modal, Button, Form } from "react-bootstrap";
import { RESTORE_BLOCKED, formatDate } from "./backupHelpers";

const CONFIRM_WORD = "RESTORE";

/**
 * Restore flow in one modal.
 * stage: "pick" → "confirm" → "restoring" → "done" | "error"
 */
const BackupRestoreModal = ({ backup, stage, result, error, onStageChange, onRestore, onClose }) => {
  const restorable = backup.collections.filter((c) => !RESTORE_BLOCKED.includes(c.collection));
  const [chosen, setChosen] = useState(() => restorable.map((c) => c.collection));
  const [typed, setTyped] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (stage === "confirm") setTimeout(() => inputRef.current?.focus(), 50);
  }, [stage]);

  const restoring = stage === "restoring";
  const toggle = (name) =>
    setChosen((list) => (list.includes(name) ? list.filter((c) => c !== name) : [...list, name]));
  const allChosen = chosen.length === restorable.length;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (stage === "pick" && chosen.length) onStageChange("confirm");
    else if (stage === "confirm" && typed === CONFIRM_WORD) onRestore(chosen);
  };

  const titles = {
    pick: "Restore Backup",
    confirm: "Overwrite Live Data?",
    restoring: "Restoring…",
    done: result?.failed?.length ? "Restore Finished With Errors" : "Restore Completed",
    error: "Restore Failed",
  };
  const headerClass =
    stage === "done"
      ? result?.failed?.length
        ? "bg-warning"
        : "bg-success text-white"
      : stage === "error" || stage === "confirm" || restoring
        ? "bg-danger text-white"
        : "bg-warning";

  return (
    <Modal show onHide={restoring ? undefined : onClose} backdrop="static" keyboard={!restoring} centered scrollable>
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton={!restoring} className={headerClass}>
          <Modal.Title as="h5">
            <i className={`fas ${restoring ? "fa-spinner fa-spin" : "fa-undo-alt"} mr-2 me-2`}></i>
            {titles[stage]}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <p className="mb-2 small text-muted">
            Backup from <strong className="text-body">{formatDate(backup.createdAt)}</strong>
          </p>

          {stage === "pick" && (
            <>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span>Collections to restore</span>
                <button
                  type="button"
                  className="btn btn-sm btn-link p-0"
                  onClick={() => setChosen(allChosen ? [] : restorable.map((c) => c.collection))}
                >
                  {allChosen ? "Clear" : "Select all"}
                </button>
              </div>
              <div className="border rounded p-2" style={{ maxHeight: 280, overflowY: "auto" }}>
                {backup.collections.map(({ collection, count }) => {
                  const blocked = RESTORE_BLOCKED.includes(collection);
                  return (
                    <div key={collection} className="custom-control custom-checkbox py-1">
                      <input
                        type="checkbox"
                        className="custom-control-input"
                        id={`rs-${collection}`}
                        checked={!blocked && chosen.includes(collection)}
                        onChange={() => toggle(collection)}
                        disabled={blocked}
                      />
                      <label className="custom-control-label d-flex w-100" htmlFor={`rs-${collection}`}>
                        <span className="text-break">{collection}</span>
                        <small className="text-muted ml-auto pl-2 text-nowrap">
                          {blocked ? "not restorable" : count != null ? `${count.toLocaleString()} docs` : ""}
                        </small>
                      </label>
                    </div>
                  );
                })}
              </div>
              {restorable.length === 0 && (
                <p className="text-danger small mt-2 mb-0">This backup has no collections that can be restored.</p>
              )}
            </>
          )}

          {stage === "confirm" && (
            <>
              <p className="mb-1">This replaces <strong>all current data</strong> in:</p>
              <p className="mb-3">
                {chosen.map((c) => (
                  <span key={c} className="badge badge-light border mr-1 mb-1">
                    {c}
                  </span>
                ))}
              </p>
              <div className="alert alert-info py-2 small">
                <i className="fas fa-shield-alt mr-1"></i>
                Your current data for these collections is saved first as a <strong>pre-restore backup</strong>,
                so you can undo this by restoring that backup.
              </div>
              {chosen.includes("users") && (
                <div className="alert alert-warning py-2 small">
                  Restoring <strong>users</strong> can sign you out if your account is not in this backup.
                </div>
              )}
              <Form.Group controlId="restore-confirm" className="mb-0">
                <Form.Label>
                  Type <strong>{CONFIRM_WORD}</strong> to continue
                </Form.Label>
                <Form.Control
                  ref={inputRef}
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder={CONFIRM_WORD}
                  autoComplete="off"
                  isInvalid={typed.length > 0 && !CONFIRM_WORD.startsWith(typed)}
                />
              </Form.Group>
            </>
          )}

          {restoring && (
            <div className="text-center py-4">
              <div className="spinner-border text-danger mb-3" role="status"></div>
              <p className="mb-1">Saving a pre-restore backup, then restoring {chosen.length} collection(s).</p>
              <p className="text-muted small mb-0">This can take a few minutes. Please keep this window open.</p>
            </div>
          )}

          {stage === "done" && result && (
            <>
              {result.restored.length > 0 && (
                <>
                  <p className="mb-1">Restored:</p>
                  <ul className="list-group list-group-flush small mb-3">
                    {result.restored.map((r) => (
                      <li key={r.collection} className="list-group-item d-flex justify-content-between px-2 py-1">
                        <span>
                          <i className="fas fa-check-circle text-success mr-2"></i>
                          {r.collection}
                        </span>
                        <span className="text-muted">{r.count.toLocaleString()} docs</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {result.failed.length > 0 && (
                <>
                  <p className="mb-1 text-danger">Failed (left unchanged):</p>
                  <ul className="list-group list-group-flush small mb-3">
                    {result.failed.map((f) => (
                      <li key={f.collection} className="list-group-item px-2 py-1">
                        <i className="fas fa-times-circle text-danger mr-2"></i>
                        <strong>{f.collection}</strong>: {f.reason}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {result.preRestoreBackup && (
                <p className="small text-muted mb-0">
                  Previous data saved as a pre-restore backup (<code>{result.preRestoreBackup}</code>).
                </p>
              )}
            </>
          )}

          {stage === "error" && <div className="alert alert-danger mb-0">{error}</div>}
        </Modal.Body>

        <Modal.Footer>
          {stage === "pick" && (
            <>
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="warning" disabled={chosen.length === 0}>
                Next <i className="fas fa-arrow-right ml-1 ms-1"></i>
              </Button>
            </>
          )}
          {(stage === "confirm" || restoring) && (
            <>
              <Button variant="secondary" onClick={() => onStageChange("pick")} disabled={restoring}>
                <i className="fas fa-arrow-left mr-1 me-1"></i> Back
              </Button>
              <Button type="submit" variant="danger" disabled={restoring || typed !== CONFIRM_WORD}>
                <i className={`fas ${restoring ? "fa-spinner fa-spin" : "fa-undo-alt"} mr-1 me-1`}></i>
                {restoring ? "Restoring…" : `Restore ${chosen.length} collection(s)`}
              </Button>
            </>
          )}
          {(stage === "done" || stage === "error") && (
            <Button variant="primary" onClick={onClose}>
              Close
            </Button>
          )}
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default BackupRestoreModal;
