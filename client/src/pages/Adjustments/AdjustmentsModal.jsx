import React, { useEffect, useRef, useState } from "react";
import { Modal, Button, Form, Spinner } from "react-bootstrap";
import { LuArrowRight } from "react-icons/lu";
import { formatAmount, formatDate } from "../../utils/commonUtils";
import { adjustedPrice } from "../../hooks/useAdjustmentsData";

/** Radio buttons styled as a segmented control */
const Segmented = ({ name, value, options, onChange, label }) => (
  <fieldset>
    <legend className="form-label fs-6 mb-2">{label}</legend>
    <div className="btn-group w-100" role="group">
      {options.map(([v, text]) => (
        <React.Fragment key={v}>
          <input
            type="radio"
            className="btn-check"
            name={name}
            id={`${name}-${v}`}
            checked={value === v}
            onChange={() => onChange(name, v)}
          />
          <label className="btn btn-outline-primary" htmlFor={`${name}-${v}`}>
            {text}
          </label>
        </React.Fragment>
      ))}
    </div>
  </fieldset>
);

const HISTORY_PAGE = 5;

const History = ({ history }) => {
  const [shown, setShown] = useState(HISTORY_PAGE);
  if (history === null) {
    return (
      <div className="placeholder-glow" aria-hidden="true">
        <span className="placeholder col-12 rounded mb-2" />
        <span className="placeholder col-10 rounded" />
      </div>
    );
  }
  if (!history.length) return <p className="small text-body-secondary m-0">No adjustments yet.</p>;
  return (
    <>
      <ul className="list-unstyled m-0 adj-history">
        {history.slice(0, shown).map((h) => {
          const discount = h.adjustmentType === "discount";
          const amount = h.valueType === "percentage" ? `${h.value}%` : formatAmount(h.value);
          return (
            <li key={h._id}>
              <div className="d-flex align-items-center flex-wrap gap-2 tabular-nums">
                <span className="text-body-secondary">{formatAmount(h.oldPrice)}</span>
                <LuArrowRight aria-hidden="true" className="text-body-secondary" />
                <span className="fw-semibold">{formatAmount(h.newPrice)}</span>
                <span className={`badge rounded-pill bg-${discount ? "danger" : "success"}-subtle text-${discount ? "danger" : "success"}-emphasis`}>
                  {discount ? "−" : "+"}
                  {amount} {discount ? "discount" : "markup"}
                </span>
                {h.createdAt && <span className="small text-body-secondary ms-auto">{formatDate(h.createdAt)}</span>}
              </div>
              {h.notes && <div className="small text-body-secondary mt-1">{h.notes}</div>}
            </li>
          );
        })}
      </ul>
      {history.length > shown && (
        <button type="button" className="btn btn-link btn-sm px-0" onClick={() => setShown((s) => s + HISTORY_PAGE)}>
          Show older ({history.length - shown} more)
        </button>
      )}
    </>
  );
};

const AdjustmentsModal = ({ selected, kind, adjustment, onChange, onApply, onClose, history, saving }) => {
  const valueRef = useRef(null);
  const show = !!selected;

  useEffect(() => {
    if (show) setTimeout(() => valueRef.current?.focus(), 150);
  }, [show]);

  const value = Number(adjustment.value) || 0;
  const valid = value > 0 && (adjustment.valueType !== "percentage" || adjustment.adjustmentType !== "discount" || value <= 100);
  const newPrice = selected ? adjustedPrice(selected.price, adjustment) : 0;
  const diff = selected ? newPrice - selected.price : 0;

  return (
    <Modal show={show} onHide={onClose} backdrop="static" size="lg" fullscreen="md-down" scrollable aria-labelledby="adjust-title">
      <Form
        className="d-flex flex-column h-100 overflow-hidden"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onApply();
        }}
      >
        <Modal.Header closeButton={!saving}>
          <Modal.Title as="h2" className="fs-5" id="adjust-title">
            Adjust price
          </Modal.Title>
        </Modal.Header>

        {selected && (
          <Modal.Body>
            <div className="adj-target mb-4">
              <div className="min-w-0">
                <div className="small text-body-secondary">{kind}</div>
                <div className="fw-semibold">{selected.name}</div>
                {selected.variant && <div className="small text-body-secondary">{selected.variant}</div>}
              </div>
              <div className="text-end">
                <div className="small text-body-secondary">Current price</div>
                <div className="fs-5 fw-bold tabular-nums">{formatAmount(selected.price)}</div>
              </div>
            </div>

            <div className="row g-3 mb-3">
              <div className="col-sm-6">
                <Segmented
                  label="Change"
                  name="adjustmentType"
                  value={adjustment.adjustmentType}
                  onChange={onChange}
                  options={[
                    ["markup", "Markup"],
                    ["discount", "Discount"],
                  ]}
                />
              </div>
              <div className="col-sm-6">
                <Segmented
                  label="By"
                  name="valueType"
                  value={adjustment.valueType}
                  onChange={onChange}
                  options={[
                    ["percentage", "Percent (%)"],
                    ["fixed", "Amount (₱)"],
                  ]}
                />
              </div>
              <div className="col-sm-6">
                <Form.Group controlId="adjust-value">
                  <Form.Label>{adjustment.valueType === "percentage" ? "Value (%)" : "Value (₱)"}</Form.Label>
                  <Form.Control
                    ref={valueRef}
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    required
                    value={adjustment.value}
                    isInvalid={adjustment.value !== "" && !valid}
                    onChange={(e) => onChange("value", e.target.value)}
                  />
                  <Form.Control.Feedback type="invalid">
                    {value <= 0 ? "Enter a value above zero." : "A discount can't be more than 100%."}
                  </Form.Control.Feedback>
                </Form.Group>
              </div>
              <div className="col-sm-6">
                <div className="adj-preview" aria-live="polite">
                  <div className="small text-body-secondary">New price</div>
                  <div className="d-flex align-items-baseline gap-2 flex-wrap">
                    <span className="fs-4 fw-bold tabular-nums">{formatAmount(newPrice)}</span>
                    {valid && (
                      <span className={`small fw-semibold ${diff < 0 ? "text-danger" : "text-success"}`}>
                        {diff < 0 ? "−" : "+"}
                        {formatAmount(Math.abs(diff))}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="col-12">
                <Form.Group controlId="adjust-notes">
                  <Form.Label>Notes (optional)</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    value={adjustment.notes}
                    placeholder="Why the price is changing"
                    onChange={(e) => onChange("notes", e.target.value)}
                  />
                </Form.Group>
              </div>
            </div>

            <h3 className="form-section-title">History</h3>
            <History key={selected._id} history={history} />
          </Modal.Body>
        )}

        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={!valid || saving}>
            {saving && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            Apply new price
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default AdjustmentsModal;
