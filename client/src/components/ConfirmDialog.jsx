import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { Modal, Button } from "react-bootstrap";

const ConfirmContext = createContext(null);

// Provides `confirm({ title, message, confirmLabel, cancelLabel, variant })`,
// which opens a dialog and resolves to true (confirmed) or false.
export const ConfirmProvider = ({ children }) => {
  const [options, setOptions] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback(
    (opts) =>
      new Promise((resolve) => {
        resolver.current = resolve;
        setOptions(opts);
      }),
    []
  );

  const close = (result) => {
    resolver.current?.(result);
    resolver.current = null;
    setOptions(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal show={!!options} onHide={() => close(false)} centered size="sm">
        <Modal.Header closeButton>
          <Modal.Title as="h2" className="fs-5">
            {options?.title ?? "Are you sure?"}
          </Modal.Title>
        </Modal.Header>
        {options?.message && <Modal.Body className="text-body-secondary">{options.message}</Modal.Body>}
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => close(false)}>
            {options?.cancelLabel ?? "Cancel"}
          </Button>
          <Button variant={options?.variant ?? "primary"} onClick={() => close(true)} autoFocus>
            {options?.confirmLabel ?? "Confirm"}
          </Button>
        </Modal.Footer>
      </Modal>
    </ConfirmContext.Provider>
  );
};

export const useConfirm = () => {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm must be used inside ConfirmProvider");
  return confirm;
};
