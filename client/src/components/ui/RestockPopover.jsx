import React, { useRef, useState } from "react";
import { Overlay, Popover, Form, Button, Spinner } from "react-bootstrap";

/**
 * "+ Stock" button that opens a small form right at the row.
 * onSubmit(quantity, remarks) must return a promise; the popover closes
 * when it resolves and stays open (keeping the input) when it rejects.
 */
const RestockPopover = ({ itemName, onSubmit, disabled }) => {
  const target = useRef(null);
  const [show, setShow] = useState(false);
  const [qty, setQty] = useState("");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  const open = () => {
    setQty("");
    setRemarks("");
    setShow(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    const quantity = parseInt(qty, 10);
    if (!(quantity > 0)) return;
    setSaving(true);
    try {
      await onSubmit(quantity, remarks.trim());
      setShow(false);
    } catch {
      // the caller shows the error toast; keep the form open to retry
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        ref={target}
        type="button"
        className="btn btn-sm btn-outline-primary text-nowrap"
        onClick={() => (show ? setShow(false) : open())}
        disabled={disabled}
        aria-expanded={show}
        aria-label={`Add stock to ${itemName}`}
      >
        + Stock
      </button>
      <Overlay target={target.current} show={show} placement="bottom-end" rootClose onHide={() => !saving && setShow(false)}>
        <Popover className="restock-popover">
          <Popover.Body>
            <Form onSubmit={submit}>
              <div className="fw-semibold mb-2 text-truncate">{itemName}</div>
              <Form.Group controlId="restock-qty" className="mb-2">
                <Form.Label className="small mb-1">Quantity to add</Form.Label>
                <Form.Control
                  type="number"
                  min="1"
                  inputMode="numeric"
                  required
                  autoFocus
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                />
              </Form.Group>
              <Form.Group controlId="restock-remarks" className="mb-3">
                <Form.Label className="small mb-1">Remarks (optional)</Form.Label>
                <Form.Control value={remarks} placeholder="Restock" onChange={(e) => setRemarks(e.target.value)} />
              </Form.Group>
              <div className="d-flex gap-2 justify-content-end">
                <Button variant="outline-secondary" size="sm" onClick={() => setShow(false)} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving || !(parseInt(qty, 10) > 0)}>
                  {saving && <Spinner size="sm" className="me-1" aria-hidden="true" />}
                  Add stock
                </Button>
              </div>
            </Form>
          </Popover.Body>
        </Popover>
      </Overlay>
    </>
  );
};

export default RestockPopover;
