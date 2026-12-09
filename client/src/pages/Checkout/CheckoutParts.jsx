import React from "react";
import { Spinner } from "react-bootstrap";
import { LuMinus, LuPlus, LuShoppingCart } from "react-icons/lu";
import { formatAmount } from "../../utils/commonUtils";
import { PaymentMethodEnum } from "../../enums/enums";

const itemLabel = (i) => (i.variant ? `${i.name} (${i.variant})` : i.name);

/** − qty + control. Going below 1 removes the line. */
export const QtyStepper = ({ value, max, onChange, label }) => (
  <div className="qty-stepper" role="group" aria-label={`Quantity of ${label}`}>
    <button type="button" aria-label={`Decrease quantity of ${label}`} onClick={() => onChange(value - 1)}>
      <LuMinus aria-hidden="true" />
    </button>
    <span aria-live="polite">{value}</span>
    <button type="button" aria-label={`Increase quantity of ${label}`} onClick={() => onChange(value + 1)} disabled={value >= max}>
      <LuPlus aria-hidden="true" />
    </button>
  </div>
);

/** Items to pick from: cards in a grid on wider screens, rows on phones. */
export const Catalog = ({ items, loading, free, qtyOf, setQty }) => {
  if (loading) {
    return (
      <div className="pos-catalog" aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="pos-item placeholder-glow" aria-hidden="true">
            <span className="placeholder col-8 rounded" />
            <span className="placeholder col-5 rounded" />
          </div>
        ))}
      </div>
    );
  }
  if (!items.length) {
    return (
      <div className="dt-empty">
        <strong>No items found</strong>
        <span>Try a different search.</span>
      </div>
    );
  }
  return (
    <ul className="pos-catalog list-unstyled m-0">
      {items.map((item) => {
        const qty = qtyOf(item._id);
        const out = item.quantity <= 0;
        const label = itemLabel(item);
        return (
          <li key={item._id} className={`pos-item ${out ? "is-out" : ""} ${qty ? "is-picked" : ""}`}>
            <div className="pos-item-info">
              <div className="fw-semibold text-truncate-2">{item.name}</div>
              <div className="small text-body-secondary">
                {[item.variant, out ? "Out of stock" : `${item.quantity.toLocaleString()} in stock`].filter(Boolean).join(" · ")}
              </div>
            </div>
            <div className="pos-item-foot">
              <span className="fw-bold tabular-nums">{free ? "Free" : formatAmount(item.retailPrice)}</span>
              {qty ? (
                <QtyStepper value={qty} max={item.quantity} label={label} onChange={(q) => setQty(item, q)} />
              ) : (
                <button
                  type="button"
                  className="pos-add"
                  aria-label={`Add ${label} to cart`}
                  disabled={out}
                  onClick={() => setQty(item, 1)}
                >
                  <LuPlus aria-hidden="true" />
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
};

/** Cart lines, buyer, payment, total and the checkout button. */
export const CartPanel = ({ free, checkout, onCheckout, headingId }) => {
  const { cart, count, total, setQty, clear, buyerName, setBuyerName, paymentMethod, setPaymentMethod, saving } = checkout;
  const cta = free ? "Record freebie" : `Complete sale · ${formatAmount(total)}`;

  return (
    <div className="pos-cart">
      <div className="pos-cart-head">
        <h2 id={headingId} className="fs-6 fw-semibold m-0 flex-grow-1">
          Cart · {count} {count === 1 ? "item" : "items"}
        </h2>
        {cart.length > 0 && (
          <button type="button" className="btn btn-sm btn-link text-body-secondary text-decoration-none" onClick={clear}>
            Clear
          </button>
        )}
      </div>

      <div className="pos-cart-lines">
        {cart.length === 0 ? (
          <div className="dt-empty">
            <LuShoppingCart aria-hidden="true" />
            <strong>Cart is empty</strong>
            <span>Add items from the list.</span>
          </div>
        ) : (
          <ul className="list-unstyled m-0">
            {cart.map((c) => (
              <li key={c.itemId} className="pos-line">
                <div className="min-w-0 flex-grow-1">
                  <div className="fw-semibold text-truncate">{c.name}</div>
                  <div className="small text-body-secondary">
                    {[c.variant, free ? "Free" : `${formatAmount(c.retailPrice)} each`].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <QtyStepper value={c.quantity} max={c.stock} label={itemLabel(c)} onChange={(q) => setQty(c, q)} />
                <span className="pos-line-total tabular-nums">{formatAmount(free ? 0 : c.retailPrice * c.quantity)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form
        className="pos-cart-foot"
        onSubmit={(e) => {
          e.preventDefault();
          onCheckout();
        }}
      >
        <div>
          <label htmlFor={`${headingId}-buyer`} className="form-label">
            {free ? "Recipient" : "Buyer name"}
          </label>
          <input
            id={`${headingId}-buyer`}
            className="form-control"
            placeholder="Optional"
            value={buyerName}
            onChange={(e) => setBuyerName(e.target.value)}
          />
        </div>

        {!free && (
          <fieldset>
            <legend className="form-label fs-6 mb-2" style={{ fontSize: "inherit" }}>
              Payment method
            </legend>
            <div className="pos-pay">
              {Object.values(PaymentMethodEnum).map((m) => (
                <React.Fragment key={m}>
                  <input
                    type="radio"
                    className="btn-check"
                    name={`${headingId}-pay`}
                    id={`${headingId}-pay-${m}`}
                    checked={paymentMethod === m}
                    onChange={() => setPaymentMethod(m)}
                  />
                  <label className="btn btn-outline-primary" htmlFor={`${headingId}-pay-${m}`}>
                    {m}
                  </label>
                </React.Fragment>
              ))}
            </div>
          </fieldset>
        )}

        <div className="d-flex align-items-baseline">
          <span className="flex-grow-1 text-body-secondary">{free ? "Reference value" : "Total"}</span>
          <span className="fs-4 fw-bold tabular-nums">{formatAmount(total)}</span>
        </div>
        {free && <p className="small text-body-secondary m-0">Recorded as free. Stock is still deducted.</p>}

        <button type="submit" className="btn btn-primary btn-lg w-100" disabled={!cart.length || saving}>
          {saving && <Spinner size="sm" className="me-2" aria-hidden="true" />}
          {cta}
        </button>
      </form>
    </div>
  );
};
