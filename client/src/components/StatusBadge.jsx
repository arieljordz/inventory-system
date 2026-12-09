import React from "react";
import { StatusEnum } from "../enums/enums";

const TONES = {
  [StatusEnum.AVAILABLE]: "success",
  [StatusEnum.OUT_OF_STOCK]: "danger",
  [StatusEnum.ON_PROCESS]: "warning",
  [StatusEnum.RETURNED]: "secondary",
  [StatusEnum.COMPLETED]: "primary",
};

const StatusBadge = ({ status }) => {
  const tone = TONES[status] || "secondary";
  return <span className={`badge rounded-pill status-badge bg-${tone}-subtle text-${tone}-emphasis`}>{status}</span>;
};

export default StatusBadge;
