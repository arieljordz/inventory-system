import React from "react";

const VerifiedBadge = ({ status }) =>
  status === true ? (
    <span className="badge rounded-pill status-badge bg-success-subtle text-success-emphasis">Verified</span>
  ) : (
    <span className="badge rounded-pill status-badge bg-warning-subtle text-warning-emphasis">Unverified</span>
  );

export default VerifiedBadge;
