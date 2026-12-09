import React from "react";

const PaymentBadge = ({ status }) => {
  const tone = status ? "success" : "danger";
  return (
    <span className={`badge rounded-pill status-badge bg-${tone}-subtle text-${tone}-emphasis`}>{status ? "Paid" : "Unpaid"}</span>
  );
};

export default PaymentBadge;
