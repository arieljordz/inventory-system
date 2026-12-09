// Turn the server's order-import details into rows for ImportResultsDialog.
// Row: { id, reason, tone } where tone is a Bootstrap colour name.

const SKIP_TONES = {
  "Product not found": "warning",
  "Order already imported": "info",
};

export const orderImportRows = (details) => [
  ...(details?.imported || []).map((item) => ({ id: item.platformOrderId, reason: item.reason || "Imported", tone: "success" })),
  ...(details?.skipped || []).map((item) => ({
    id: item.platformOrderId,
    reason: item.reason || "Skipped",
    tone: SKIP_TONES[item.reason] || "danger",
  })),
];
