// Sales and returns imports: which API to call and how to turn the server's
// details into rows for ImportResultsDialog ({ id, reason, tone }).
import { importSalesByPlatform, importReturnsByPlatform } from "../services/salesService";

const rows = (list, tone, fallback) => (list || []).map((item) => ({ id: item.platformOrderId, reason: item.reason || fallback, tone }));

export const salesImportRows = (details) => [
  ...rows(details?.updated, "success", "Marked as paid"),
  ...rows(details?.alreadyPaid, "info", "Order already marked as paid"),
  ...rows(details?.notFound, "danger", "Order not found"),
];

export const returnImportRows = (details) => [
  ...rows(details?.updated, "success", "Marked as returned"),
  ...rows(details?.alreadyReturned, "info", "Order already marked as returned"),
  ...rows(details?.notFound, "danger", "Order not found"),
  ...rows(details?.skipped, "warning", "Skipped"),
  ...rows(details?.failedRestocks, "warning", "Restock failed"),
];

export const importHandlers = {
  sales: {
    api: importSalesByPlatform,
    toRows: salesImportRows,
    successMessage: "Sales imported successfully!",
  },
  returned: {
    api: importReturnsByPlatform,
    toRows: returnImportRows,
    successMessage: "Returned orders imported successfully!",
  },
};
