import React, { useEffect, useRef, useState } from "react";
import { Modal, Button, Form } from "react-bootstrap";

const CONFIRM_WORD = "DELETE";

/**
 * Confirm → deleting → result, all inside one modal.
 * stage: "confirm" | "deleting" | "done" | "error"
 */
const SettingsCleanupModal = ({ show, stage, criteriaText, collection, count, result, error, onConfirm, onClose }) => {
  const [typed, setTyped] = useState("");
  const inputRef = useRef(null);

  // Reset the confirmation text each time the modal opens
  useEffect(() => {
    if (show) setTyped("");
  }, [show]);

  const deleting = stage === "deleting";
  const canDelete = typed === CONFIRM_WORD && !deleting;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (canDelete) onConfirm();
  };

  const header = {
    confirm: { cls: "bg-danger text-white", icon: "fa-exclamation-triangle", title: "Confirm Data Cleanup" },
    deleting: { cls: "bg-danger text-white", icon: "fa-spinner fa-spin", title: "Deleting Records…" },
    done: { cls: "bg-success text-white", icon: "fa-check-circle", title: "Cleanup Completed" },
    error: { cls: "bg-warning", icon: "fa-times-circle", title: "Cleanup Not Completed" },
  }[stage] || {};

  return (
    <Modal
      show={show}
      onHide={deleting ? undefined : onClose}
      backdrop="static"
      keyboard={!deleting}
      centered
      onEntered={() => inputRef.current?.focus()}
    >
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton={!deleting} className={header.cls}>
          <Modal.Title>
            <i className={`fas ${header.icon} me-2 mr-2`}></i>
            {header.title}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {/* Summary is shown in every stage */}
          <table className="table table-sm table-bordered mb-3">
            <tbody>
              <tr>
                <th style={{ width: 120 }}>Collection</th>
                <td>
                  <code>{collection}</code>
                </td>
              </tr>
              <tr>
                <th>Filter</th>
                <td>{criteriaText}</td>
              </tr>
              <tr>
                <th>Records</th>
                <td className="fw-bold font-weight-bold text-danger">{count?.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>

          {stage === "confirm" && (
            <>
              <div className="alert alert-warning py-2 mb-3">
                <i className="fas fa-info-circle me-1 mr-1"></i>
                This permanently deletes the records above and <strong>cannot be undone</strong>.
                Consider taking a backup in <em>System Backups</em> first.
              </div>
              <Form.Group controlId="cleanup-confirm">
                <Form.Label>
                  Type <strong>{CONFIRM_WORD}</strong> to confirm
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

          {deleting && (
            <div className="text-center py-3">
              <div className="spinner-border text-danger mb-2" role="status"></div>
              <p className="text-muted mb-0">
                Deleting in batches. Please keep this window open.
              </p>
            </div>
          )}

          {stage === "done" && result && (
            <div className="alert alert-success mb-0">
              Deleted <strong>{result.deletedCount.toLocaleString()}</strong> record(s) from{" "}
              <code>{collection}</code>. The preview has been refreshed.
            </div>
          )}

          {stage === "error" && (
            <div className="alert alert-danger mb-0">
              {error}
              <div className="small mt-1">Run Select First again to review the current data before retrying.</div>
            </div>
          )}
        </Modal.Body>

        <Modal.Footer>
          {stage === "confirm" || deleting ? (
            <>
              <Button variant="secondary" onClick={onClose} disabled={deleting}>
                <i className="fas fa-times-circle me-1 mr-1"></i> Cancel
              </Button>
              <Button type="submit" variant="danger" disabled={!canDelete}>
                <i className={`fas ${deleting ? "fa-spinner fa-spin" : "fa-trash-alt"} me-1 mr-1`}></i>
                {deleting ? "Deleting…" : `Delete ${count?.toLocaleString()} Record(s)`}
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={onClose}>
              Close
            </Button>
          )}
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default SettingsCleanupModal;
