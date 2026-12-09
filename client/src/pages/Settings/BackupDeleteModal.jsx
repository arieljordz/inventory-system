import React from "react";
import { LuTrash2 } from "react-icons/lu";
import { Modal, Button, Spinner } from "react-bootstrap";
import { formatDate, formatSize } from "./backupHelpers";

const BackupDeleteModal = ({ backup, deleting, onConfirm, onClose }) => {
  if (!backup) return null;
  return (
    <Modal show onHide={deleting ? undefined : onClose} backdrop="static" keyboard={!deleting} centered>
      <Modal.Header closeButton={!deleting}>
        <Modal.Title as="h2" className="fs-5">
          Delete this backup?
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="mb-2">
          <strong>{formatDate(backup.createdAt)}</strong>
        </p>
        <p className="text-body-secondary small mb-3">
          {backup.collections.length} collection(s) · {formatSize(backup.sizeBytes)}
        </p>
        <div className="alert alert-warning py-2 small mb-0">
          The backup files are removed from the server. This cannot be undone.
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onClose} disabled={deleting}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={deleting}>
          {deleting ? <Spinner size="sm" className="me-1" aria-hidden="true" /> : <LuTrash2 className="me-1" aria-hidden="true" />}
          {deleting ? "Deleting…" : "Delete"}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default BackupDeleteModal;
