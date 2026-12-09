import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { Modal, Button, Form } from "react-bootstrap";

const ConfirmContext = createContext(null);

/**
 * Provides `confirm(options)`, which opens a dialog and resolves to true
 * (confirmed) or false. Options: title, message, confirmLabel, cancelLabel,
 * (null hides the cancel button), variant ("primary" | "danger" ...), and optionally
 * requireText: { label, placeholder, validate(value) -> error string | null }
 * to make the user type something (e.g. a verification code) first.
 */
export const ConfirmProvider = ({ children }) => {
  const [options, setOptions] = useState(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const resolver = useRef(null);

  const confirm = useCallback(
    (opts) =>
      new Promise((resolve) => {
        resolver.current = resolve;
        setText("");
        setError("");
        setOptions(opts);
      }),
    []
  );

  const close = (result) => {
    resolver.current?.(result);
    resolver.current = null;
    setOptions(null);
  };

  const require = options?.requireText;

  const handleConfirm = (e) => {
    e.preventDefault();
    if (require) {
      const problem = require.validate?.(text.trim());
      if (problem) {
        setError(problem);
        return;
      }
    }
    close(true);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal show={!!options} onHide={() => close(false)} centered aria-labelledby="confirm-title">
        <Form onSubmit={handleConfirm}>
          <Modal.Header closeButton>
            <Modal.Title as="h2" className="fs-5" id="confirm-title">
              {options?.title ?? "Are you sure?"}
            </Modal.Title>
          </Modal.Header>
          {(options?.message || require) && (
            <Modal.Body>
              {options?.message && <p className="text-body-secondary mb-0">{options.message}</p>}
              {require && (
                <Form.Group controlId="confirm-text" className={options?.message ? "mt-3" : ""}>
                  <Form.Label>{require.label}</Form.Label>
                  <Form.Control
                    autoFocus
                    autoComplete="off"
                    value={text}
                    placeholder={require.placeholder}
                    isInvalid={!!error}
                    onChange={(e) => {
                      setText(e.target.value);
                      setError("");
                    }}
                  />
                  <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
                </Form.Group>
              )}
            </Modal.Body>
          )}
          <Modal.Footer>
            {options?.cancelLabel !== null && (
              <Button variant="outline-secondary" onClick={() => close(false)}>
                {options?.cancelLabel ?? "Cancel"}
              </Button>
            )}
            <Button
              type="submit"
              variant={options?.variant ?? "primary"}
              autoFocus={!require}
              disabled={!!require && !text.trim()}
            >
              {options?.confirmLabel ?? "Confirm"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </ConfirmContext.Provider>
  );
};

export const useConfirm = () => {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm must be used inside ConfirmProvider");
  return confirm;
};
