// routes/settingsRoutes.js
import { Router } from "express";
import {
  getCollections,
  backupCollections,
  getBackupProgress,
  listBackups,
  downloadBackup,
  downloadBackupZip,
  restoreBackup,
  deleteBackup,
  getCleanupDateFields,
  previewCleanup,
  executeCleanup,
  getFeatureFlags,
  getFeatureFlag,
  updateFeatureFlag,
  getOrderByNumber,
  updateOrderById,
  getCommission,
  updateCommission,
} from "../controllers/settingsController.js";
import { authenticate } from "../middlewares/authMiddleware.js";
import { authorize } from "../middlewares/roleMiddleware.js";
import { UserRoleEnum } from "../enums/enums.js";

const router = Router();
const adminOnly = [authenticate, authorize(UserRoleEnum.ADMIN)];

router.get("/commission", authenticate, getCommission);

router.put("/commission", authenticate, updateCommission);

// 💾 Backups & restore (admin only)
router.get("/collections", ...adminOnly, getCollections);
router.post("/backup", ...adminOnly, backupCollections);
router.get("/backup/status", ...adminOnly, getBackupProgress);
router.get("/backups", ...adminOnly, listBackups);
router.get("/backup/download/:file", ...adminOnly, downloadBackup);
router.get("/backups/:folder/download", ...adminOnly, downloadBackupZip);
router.post("/backups/:folder/restore", ...adminOnly, restoreBackup);
router.delete("/backups/:folder", ...adminOnly, deleteBackup);

// 🧹 Data cleanup (admin only). Preview is read-only; execute requires a
// matching preview token.
router.get("/cleanup/:collection/date-fields", ...adminOnly, getCleanupDateFields);
router.post("/cleanup/preview", ...adminOnly, previewCleanup);
router.post("/cleanup/execute", ...adminOnly, executeCleanup);

router.get("/feature-flags", authenticate, getFeatureFlags);

router.get("/feature-flags/:key", authenticate, getFeatureFlag);

router.put("/feature-flags/:key", authenticate, updateFeatureFlag);

router.get("/number/:orderNumber", authenticate, getOrderByNumber);

router.put("/:id", authenticate, updateOrderById);

export default router;
