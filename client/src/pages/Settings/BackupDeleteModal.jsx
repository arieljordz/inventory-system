import React from "react";
import { Modal, Button } from "react-bootstrap";
import { formatDate, formatSize } from "./backupHelpers";

const BackupDeleteModal = ({ backup, deleting, onConfirm, onClose }) => {
  if (!backup) return null;
  return (
    <Modal show onHide={deleting ? undefined : onClose} backdrop="static" keyboard={!deleting} centered>
      <Modal.Header closeButton={!deleting} className="bg-danger text-white">
        <Modal.Title as="h5">
          <i className="fas fa-trash-alt mr-2 me-2"></i>Delete Backup?
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="mb-2">
          <strong>{formatDate(backup.createdAt)}</strong>
        </p>
        <p className="text-muted small mb-3">
          {backup.collections.length} collection(s) · {formatSize(backup.sizeBytes)}
        </p>
        <div className="alert alert-warning py-2 small mb-0">
          The backup files are removed from the server. This cannot be undone.
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={deleting}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={deleting}>
          <i className={`fas ${deleting ? "fa-spinner fa-spin" : "fa-trash-alt"} mr-1 me-1`}></i>
          {deleting ? "Deleting…" : "Delete"}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default BackupDeleteModal;
