import React from "react";
import { Modal, Button } from "react-bootstrap";

// Shown where the app can only be installed from the browser's own menu
const InstallHelpModal = ({ steps, onClose }) => (
  <Modal show={!!steps} onHide={onClose} centered aria-labelledby="install-help-title">
    <Modal.Header closeButton>
      <Modal.Title as="h2" className="fs-5" id="install-help-title">
        Install the app
      </Modal.Title>
    </Modal.Header>
    <Modal.Body>
      <ol className="mb-0 ps-3">
        {steps?.map((step) => (
          <li key={step} className="mb-2">
            {step}
          </li>
        ))}
      </ol>
    </Modal.Body>
    <Modal.Footer>
      <Button variant="outline-secondary" onClick={onClose}>
        Close
      </Button>
    </Modal.Footer>
  </Modal>
);

export default InstallHelpModal;
