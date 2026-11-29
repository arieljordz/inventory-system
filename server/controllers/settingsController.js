// controllers/settingsController.js
import fs from "fs";
import archiver from "archiver";
import Settings from "../models/Settings.js";
import Order from "../models/Order.js";
import { logAudit } from "../utils/auditLogger.js";
import FeatureFlag from "../models/FeatureFlag.js";
import { auditContext } from "../utils/requestUtils.js";
import {
  BackupTypeEnum,
  listCollectionNames,
  startBackup,
  getBackupStatus,
  getBackupArchive,
  listBackups as listSavedBackups,
  deleteBackup as removeBackup,
  restoreBackup as runRestore,
  resolveBackupPath,
} from "../utils/backupUtils.js";
import {
  getDateFields,
  previewCleanup as runPreview,
  executeCleanup as runCleanup,
  describeCriteria,
} from "../utils/cleanupUtils.js";

// Send BackupError statuses (400/404/409) as-is, anything else as 500
const sendBackupError = (res, error, fallback) => {
  if (!error.status) console.error(`${fallback}:`, error);
  res.status(error.status || 500).json({ error: error.status ? error.message : fallback });
};

// ---------- Data cleanup ----------

// GET /settings/cleanup/:collection/date-fields
export const getCleanupDateFields = async (req, res) => {
  try {
    res.status(200).json(await getDateFields(req.params.collection));
  } catch (error) {
    sendBackupError(res, error, "Failed to read date fields");
  }
};

// POST /settings/cleanup/preview - read-only
// body: { collection, method: "date"|"id", dateField, startDate, endDate, documentId, page, limit }
export const previewCleanup = async (req, res) => {
  try {
    const { page, limit, ...criteria } = req.body || {};
    res.status(200).json(await runPreview(criteria, { userId: req.user?._id, page, limit }));
  } catch (error) {
    sendBackupError(res, error, "Preview failed");
  }
};

// POST /settings/cleanup/execute
// body: same criteria as the preview + { previewToken, issuedAt, expectedCount }
export const executeCleanup = async (req, res) => {
  try {
    const { previewToken, issuedAt, expectedCount, ...criteria } = req.body || {};
    const result = await runCleanup(criteria, {
      previewToken,
      issuedAt,
      expectedCount,
      userId: req.user?._id,
    });

    await logAudit({
      ...auditContext(req),
      action: "DATA_CLEANUP",
      description: `Deleted ${result.deletedCount} record(s) from ${describeCriteria(result.criteria)}`,
      collectionName: result.criteria.collection,
      after: result,
    });

    res.status(200).json({ message: "Cleanup completed", ...result });
  } catch (error) {
    sendBackupError(res, error, "Cleanup failed");
  }
};

// GET /settings/collections - collection names in the app database
export const getCollections = async (req, res) => {
  try {
    res.status(200).json(await listCollectionNames());
  } catch (error) {
    sendBackupError(res, error, "Failed to fetch collections");
  }
};

// POST /settings/backup - { collections: ["products", ...] | ["all"] }
// Starts the backup in the background and responds 202 with the job;
// follow its progress with GET /settings/backup/status.
export const backupCollections = async (req, res) => {
  try {
    const audit = auditContext(req);
    const { job } = await startBackup({
      collections: req.body?.collections,
      type: BackupTypeEnum.MANUAL,
      userId: req.user?._id,
      onComplete: (manifest) =>
        logAudit({
          ...audit,
          action: "CREATE_BACKUP",
          description: `Backed up ${manifest.collections.length} collection(s) to ${manifest.folder}`,
          collectionName: "Backup",
          after: manifest,
        }),
    });

    res.status(202).json({ message: "Backup started", job });
  } catch (error) {
    sendBackupError(res, error, "Backup failed");
  }
};

// GET /settings/backup/status - current or last backup job with progress
export const getBackupProgress = async (req, res) => {
  res.status(200).json(getBackupStatus());
};

// GET /settings/backups - saved backups, newest first
export const listBackups = async (req, res) => {
  try {
    res.status(200).json(listSavedBackups());
  } catch (error) {
    sendBackupError(res, error, "Failed to list backups");
  }
};

// GET /settings/backup/download/:file - one backup JSON file
export const downloadBackup = async (req, res) => {
  try {
    const filePath = resolveBackupPath(req.params.file);
    if (!filePath.endsWith(".json") || !fs.existsSync(filePath)) {
      return res.status(404).json({ error: "File not found" });
    }
    res.download(filePath);
  } catch (error) {
    sendBackupError(res, error, "Download failed");
  }
};

// GET /settings/backups/:folder/download - every file of a backup as one zip.
// The zip holds a single folder named like the zip, e.g.
// backups_11292026_1030PM.zip → backups_11292026_1030PM/<collection>.json
export const downloadBackupZip = async (req, res) => {
  let archiveInfo;
  try {
    archiveInfo = getBackupArchive(req.params.folder);
  } catch (error) {
    return sendBackupError(res, error, "Download failed");
  }

  const { name, files } = archiveInfo;
  res.attachment(`${name}.zip`);
  res.setHeader("Access-Control-Expose-Headers", "Content-Disposition");

  const archive = archiver("zip", { zlib: { level: 6 } });
  archive.on("warning", (err) => console.warn("Backup zip warning:", err));
  archive.on("error", (err) => {
    console.error("Backup zip failed:", err);
    res.destroy(err);
  });
  // Stop zipping if the browser cancels the download
  res.on("close", () => {
    if (!res.writableFinished) archive.abort();
  });

  archive.pipe(res);
  for (const file of files) archive.file(file.path, { name: `${name}/${file.name}` });
  await archive.finalize();
};

// POST /settings/backups/:folder/restore - { collections: [...] | ["all"], confirm: "<folder>" }
export const restoreBackup = async (req, res) => {
  const { folder } = req.params;
  try {
    // Require the caller to repeat the backup name, so a stray request
    // can never overwrite data
    if (req.body?.confirm !== folder) {
      return res.status(400).json({ error: "Restore not confirmed" });
    }

    const result = await runRestore({
      folder,
      collections: req.body?.collections,
      userId: req.user?._id,
    });

    await logAudit({
      ...auditContext(req),
      action: "RESTORE_BACKUP",
      description: `Restored ${result.restored.map((r) => r.collection).join(", ") || "nothing"} from ${folder}${
        result.preRestoreBackup ? ` (previous data saved to ${result.preRestoreBackup})` : ""
      }`,
      collectionName: "Backup",
      after: result,
    });

    res.status(result.failed.length ? 207 : 200).json({
      message: result.failed.length ? "Restore finished with errors" : "Restore completed",
      ...result,
    });
  } catch (error) {
    sendBackupError(res, error, "Restore failed");
  }
};

// DELETE /settings/backups/:folder
export const deleteBackup = async (req, res) => {
  const { folder } = req.params;
  try {
    removeBackup(folder);
    await logAudit({
      ...auditContext(req),
      action: "DELETE_BACKUP",
      description: `Deleted backup ${folder}`,
      collectionName: "Backup",
    });
    res.status(200).json({ message: "Backup deleted" });
  } catch (error) {
    sendBackupError(res, error, "Delete failed");
  }
};

// Feature Flags End Points
export const getFeatureFlags = async (req, res) => {
  try {
    const flags = await FeatureFlag.find().sort({ createdAt: -1 });
    return res.json(flags);
  } catch (error) {
    console.error("Error fetching feature flags:", error);
    return res.status(500).json({ message: "Failed to fetch feature flags" });
  }
};

export const updateFeatureFlag = async (req, res) => {
  try {
    const { key } = req.params;
    const { enabled, description } = req.body;

    const flag = await FeatureFlag.findOneAndUpdate(
      { key },
      {
        ...(enabled !== undefined && { enabled }),
        ...(description !== undefined && { description }),
        updatedBy: req.user?._id, // optional
      },
      { new: true }
    );

    if (!flag) {
      return res
        .status(404)
        .json({ message: `Feature flag '${key}' not found` });
    }

    return res.json(flag);
  } catch (error) {
    console.error("Error updating feature flag:", error);
    return res.status(500).json({ message: "Failed to update feature flag" });
  }
};

export const getFeatureFlag = async (req, res) => {
  try {
    const { key } = req.params;
    const flag = await FeatureFlag.findOne({ key });

    if (!flag) {
      return res
        .status(404)
        .json({ message: `Feature flag '${key}' not found` });
    }

    return res.json(flag);
  } catch (error) {
    console.error("Error fetching feature flag:", error);
    return res.status(500).json({ message: "Failed to fetch feature flag" });
  }
};

// Support Order Endpoints
export const getOrderByNumber = async (req, res) => {
  try {
    const { orderNumber } = req.params;
    const orders = await Order.find({ orderNumber }).populate("product");

    if (!orders || orders.length === 0) {
      return res.status(404).json({ message: "No orders found" });
    }

    // console.log("Fetched orders:", orders);
    res.json(orders);
  } catch (error) {
    console.error("Error fetching orders:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const updateOrderById = async (req, res) => {
  try {
    const { id } = req.params; // use unique _id instead of orderNumber
    const { status, isPaid, remarks, quantity, price, orderDate } = req.body;

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const before = order.toObject();

    if (status) order.status = status;
    if (typeof isPaid === "boolean") order.isPaid = isPaid;
    if (remarks !== undefined) order.remarks = remarks;
    if (quantity !== undefined && !isNaN(quantity))
      order.quantity = Number(quantity);
    if (price !== undefined && !isNaN(price)) order.price = Number(price);
    if (orderDate) {
      const parsedDate = new Date(orderDate);
      if (!isNaN(parsedDate)) order.orderDate = parsedDate;
    }

    await order.save();

    await logAudit({
      action: "SUPPORT_UPDATE_ORDER",
      user: req.user?._id || null,
      description: `Updated order ${order.orderNumber}`,
      collectionName: "Order",
      documentId: order._id,
      before,
      after: order.toObject(),
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });

    res.json({ message: "Order updated successfully", order });
  } catch (error) {
    console.error("Error updating order:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// 🔍 GET Commission
export const getCommission = async (req, res) => {
  try {
    const setting = await Settings.findOne({ key: "commissionRate" });

    if (!setting) {
      return res.json({ key: "commissionRate", value: 0.25 });
    }

    res.json(setting);
  } catch (error) {
    console.error("Error fetching commission:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ✏️ UPDATE commission
export const updateCommission = async (req, res) => {
  try {
    const { value } = req.body;

    if (value === undefined || typeof value !== "number") {
      return res.status(400).json({ message: "Invalid commission value" });
    }

    const updated = await Settings.findOneAndUpdate(
      { key: "commissionRate" },
      { value },
      { new: true, upsert: true }
    );

    res.json({
      message: "Commission updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};
