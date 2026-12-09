import React, { useEffect, useRef, useState } from "react";
import { LuArrowLeft, LuArrowRight, LuCircleCheck, LuCircleX, LuShieldCheck, LuUndo2 } from "react-icons/lu";
import { Modal, Button, Form, Spinner } from "react-bootstrap";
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
    pick: "Restore backup",
    confirm: "Overwrite live data?",
    restoring: "Restoring…",
    done: result?.failed?.length ? "Restore finished with errors" : "Restore completed",
    error: "Restore failed",
  };

  return (
    <Modal show onHide={restoring ? undefined : onClose} backdrop="static" keyboard={!restoring} centered scrollable>
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton={!restoring}>
          <Modal.Title as="h2" className="fs-5">
            {titles[stage]}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <p className="mb-2 small text-body-secondary">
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
                    <div key={collection} className="form-check py-1">
                      <input
                        type="checkbox"
                        className="form-check-input"
                        id={`rs-${collection}`}
                        checked={!blocked && chosen.includes(collection)}
                        onChange={() => toggle(collection)}
                        disabled={blocked}
                      />
                      <label className="form-check-label d-flex w-100" htmlFor={`rs-${collection}`}>
                        <span className="text-break">{collection}</span>
                        <small className="text-body-secondary ms-auto ps-2 text-nowrap">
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
                  <span key={c} className="badge rounded-pill bg-body-tertiary text-body border me-1 mb-1">
                    {c}
                  </span>
                ))}
              </p>
              <div className="alert alert-info py-2 small">
                <LuShieldCheck className="me-1" aria-hidden="true" />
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
              <p className="text-body-secondary small mb-0">This can take a few minutes. Please keep this window open.</p>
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
                          <LuCircleCheck className="text-success me-2" aria-hidden="true" />
                          {r.collection}
                        </span>
                        <span className="text-body-secondary">{r.count.toLocaleString()} docs</span>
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
                        <LuCircleX className="text-danger me-2" aria-hidden="true" />
                        <strong>{f.collection}</strong>: {f.reason}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {result.preRestoreBackup && (
                <p className="small text-body-secondary mb-0">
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
              <Button variant="outline-secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="warning" disabled={chosen.length === 0}>
                Next <LuArrowRight className="ms-1" aria-hidden="true" />
              </Button>
            </>
          )}
          {(stage === "confirm" || restoring) && (
            <>
              <Button variant="outline-secondary" onClick={() => onStageChange("pick")} disabled={restoring}>
                <LuArrowLeft className="me-1" aria-hidden="true" /> Back
              </Button>
              <Button type="submit" variant="danger" disabled={restoring || typed !== CONFIRM_WORD}>
                {restoring ? <Spinner size="sm" className="me-1" aria-hidden="true" /> : <LuUndo2 className="me-1" aria-hidden="true" />}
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
