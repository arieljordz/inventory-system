import React from "react";

// Stock count with a colour cue: none (danger), under 10 (warning), else normal
export const stockTone = (quantity = 0) => (quantity === 0 ? "danger" : quantity < 10 ? "warning" : null);

const QuantityBadge = ({ quantity = 0, unit = "pcs" }) => {
  const tone = stockTone(quantity);
  return (
    <span className={`stock-level ${tone ? `text-${tone}-emphasis` : ""}`}>
      {tone && <span className={`stock-dot bg-${tone}`} aria-hidden="true" />}
      <span className="fw-semibold">{Number(quantity).toLocaleString()}</span>
      <span className="text-body-secondary small">{unit}</span>
      {tone && <span className="visually-hidden">{quantity === 0 ? "(out of stock)" : "(low stock)"}</span>}
    </span>
  );
};

export default QuantityBadge;
