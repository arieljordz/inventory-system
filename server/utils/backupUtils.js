// utils/backupUtils.js
// Database backup and restore.
//
// Layout on disk (unchanged from before, plus a manifest):
//   backups/backups_YYYYMMDD_HHmmss/
//     <collection>_MMDDYYYY.json   - one MongoDB Extended JSON array per collection
//     manifest.json                - what the backup contains (new; older
//                                    backups without it are still readable)
import fs from "fs";
import path from "path";
import { once } from "events";
import moment from "moment-timezone";
import mongoose from "mongoose";
import { BSON } from "mongodb";

const { EJSON } = BSON;

export const BACKUP_DIR = path.resolve("./backups");
const TIMEZONE = "Asia/Manila";
const MANIFEST = "manifest.json";
const FOLDER_PATTERN = /^backups_\d{8}_\d{6}(?:_\d+)?$/;
const RESTORE_BATCH_SIZE = 1000;

// Collections that must never be overwritten by a restore. The audit log has
// to survive restores so there is a record of who restored what.
export const RESTORE_BLOCKED = new Set(["auditlogs"]);

export const BackupTypeEnum = Object.freeze({
  MANUAL: "manual",
  DAILY: "daily",
  PRE_RESTORE: "pre-restore",
});

export class BackupError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ---------- Helpers ----------

const getDb = (db) => db || mongoose.connection.db;

// Only one backup/restore/cleanup at a time per server process
let activeJob = null;
const assertIdle = () => {
  if (activeJob) {
    throw new BackupError(409, `A ${activeJob} is already running. Try again when it finishes.`);
  }
};
export const runExclusive = async (label, fn) => {
  assertIdle();
  activeJob = label;
  try {
    return await fn();
  } finally {
    activeJob = null;
  }
};

// Label of the running backup/restore/cleanup, or null
export const getActiveJob = () => activeJob;

// Resolve a path inside BACKUP_DIR, rejecting anything that escapes it
export const resolveBackupPath = (relativePath = "") => {
  const resolved = path.resolve(BACKUP_DIR, relativePath);
  if (resolved !== BACKUP_DIR && !resolved.startsWith(BACKUP_DIR + path.sep)) {
    throw new BackupError(400, "Invalid backup path");
  }
  return resolved;
};

const assertFolderName = (folder) => {
  if (!FOLDER_PATTERN.test(folder || "")) throw new BackupError(400, "Invalid backup name");
};

// Collection name from "<name>_MMDDYYYY.json"
const collectionFromFile = (file) => file.match(/^(.+)_\d{8}\.json$/)?.[1] ?? null;

export const listCollectionNames = async (db) => {
  const collections = await getDb(db).listCollections({}, { nameOnly: true }).toArray();
  return collections
    .map((c) => c.name)
    .filter((name) => !name.startsWith("system.") && !name.includes("__restore_"))
    .sort();
};

// Stream a collection to a JSON array file without loading it into memory.
// `onDoc(bytes)` is called after each document (for progress tracking).
const writeCollectionFile = async (collection, filePath, onDoc) => {
  const stream = fs.createWriteStream(filePath, { encoding: "utf-8" });
  // Without a listener, a late stream error (e.g. its folder was removed
  // after a failure) is unhandled and crashes the server
  let streamError = null;
  stream.on("error", (err) => (streamError = err));
  let count = 0;
  try {
    stream.write("[\n");
    // promoteValues: false keeps BSON number types (a double 5.0 would
    // otherwise come back as the JS number 5 and be written as an int)
    for await (const doc of collection.find({}, { promoteValues: false })) {
      // Canonical Extended JSON keeps exact types (int vs double, dates, ids)
      const chunk = `${count ? ",\n" : ""}${EJSON.stringify(doc, { relaxed: false })}`;
      if (!stream.write(chunk)) await once(stream, "drain");
      count++;
      onDoc?.(chunk.length);
      if (streamError) throw streamError;
    }
    if (streamError) throw streamError;
    stream.end("\n]\n");
    await once(stream, "finish");
    return count;
  } catch (error) {
    // Wait for the file handle to close so the caller can delete the folder
    if (!stream.closed) {
      const closed = once(stream, "close").catch(() => {});
      stream.destroy();
      await closed;
    }
    throw error;
  }
};

const newFolderName = () => {
  const base = `backups_${moment().tz(TIMEZONE).format("YYYYMMDD_HHmmss")}`;
  let name = base;
  for (let i = 2; fs.existsSync(path.join(BACKUP_DIR, name)); i++) name = `${base}_${i}`;
  return name;
};

const folderSize = (folderPath) =>
  fs.readdirSync(folderPath).reduce((sum, f) => sum + fs.statSync(path.join(folderPath, f)).size, 0);

// Read a backup's manifest, or rebuild one for older backups that lack it
const readManifest = (folder) => {
  const folderPath = resolveBackupPath(folder);
  const manifestPath = path.join(folderPath, MANIFEST);
  if (fs.existsSync(manifestPath)) {
    return JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
  }

  const [, date, time] = folder.match(/^backups_(\d{8})_(\d{6})/) || [];
  return {
    folder,
    type: BackupTypeEnum.MANUAL,
    createdAt: date ? moment.tz(`${date}${time}`, "YYYYMMDDHHmmss", TIMEZONE).toISOString() : null,
    createdBy: null,
    collections: fs
      .readdirSync(folderPath)
      .map((file) => ({ collection: collectionFromFile(file), file: `${folder}/${file}`, count: null }))
      .filter((c) => c.collection),
  };
};

// ---------- Backup ----------

// Resolve ["all"] or a list of names to existing collections
const resolveSelection = async (collections, database) => {
  if (!Array.isArray(collections) || collections.length === 0) {
    throw new BackupError(400, "Select at least one collection to back up");
  }
  const existing = await listCollectionNames(database);
  const selected = collections.includes("all")
    ? existing
    : [...new Set(collections)].filter((name) => existing.includes(name));
  if (selected.length === 0) {
    throw new BackupError(400, "None of the selected collections exist");
  }
  return selected;
};

/**
 * Write the selected collections to a new timestamped folder.
 * If `job` is given, its progress fields are updated as documents are written.
 */
const writeBackup = async ({ selected, type, userId, database, job }) => {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const folder = newFolderName();
  const folderPath = path.join(BACKUP_DIR, folder);
  fs.mkdirSync(folderPath);
  if (job) job.folder = folder;

  const dateSuffix = moment().tz(TIMEZONE).format("MMDDYYYY");
  const backups = [];
  try {
    for (const [index, name] of selected.entries()) {
      const fileName = `${name}_${dateSuffix}.json`;
      const entry = job?.collections[index];
      if (entry) entry.status = "running";

      const count = await writeCollectionFile(
        database.collection(name),
        path.join(folderPath, fileName),
        entry &&
          ((bytes) => {
            entry.done++;
            job.processedDocuments++;
            job.bytesWritten += bytes;
          })
      );

      if (entry) {
        // The estimate can be off; the real count is now known
        job.totalDocuments += count - entry.total;
        entry.total = count;
        entry.status = "done";
      }
      backups.push({ collection: name, file: `${folder}/${fileName}`, count });
    }

    const manifest = {
      folder,
      type,
      createdAt: new Date().toISOString(),
      createdBy: userId ? String(userId) : null,
      collections: backups,
    };
    fs.writeFileSync(path.join(folderPath, MANIFEST), JSON.stringify(manifest, null, 2));
    return manifest;
  } catch (error) {
    job?.collections.forEach((c) => c.status === "running" && (c.status = "failed"));
    // Don't leave a half-written backup behind (the old code left empty folders)
    fs.rmSync(folderPath, { recursive: true, force: true });
    throw error;
  }
};

// Used inside restore (already holds the lock); no progress tracking
const createBackupUnlocked = async ({ collections, type = BackupTypeEnum.MANUAL, userId = null, db }) => {
  const database = getDb(db);
  const selected = await resolveSelection(collections, database);
  return writeBackup({ selected, type, userId, database });
};

// ---------- Backup jobs (progress) ----------

// The running backup, or the last finished one (kept so the UI can show
// its result). In memory only: a server restart forgets it.
let backupJob = null;
let jobSeq = 0;

// Public view of a job: no internal fields, plus a computed percentage
const jobSnapshot = (job) => {
  if (!job) return null;
  const percent =
    job.status === "completed"
      ? 100
      : job.totalDocuments > 0
        ? Math.min(99, Math.floor((job.processedDocuments / job.totalDocuments) * 100))
        : 0;
  return { ...job, collections: job.collections.map((c) => ({ ...c })), percent };
};

// Folder of the backup still being written (not a finished backup yet)
const runningFolder = () => (backupJob?.status === "running" ? backupJob.folder : null);

/** Current or last backup job, plus whichever exclusive job is running. */
export const getBackupStatus = () => ({ job: jobSnapshot(backupJob), busy: activeJob });

/**
 * Start a backup in the background and return as soon as it is running.
 * Validation and lock errors are thrown before it starts.
 * `onComplete(manifest)` runs after a successful backup (e.g. audit log).
 * Returns { job, done } where `done` resolves to the manifest or rejects.
 */
export const startBackup = async ({ collections, type = BackupTypeEnum.MANUAL, userId = null, db, onComplete }) => {
  assertIdle();
  const database = getDb(db);
  const selected = await resolveSelection(collections, database);

  // Estimated sizes (fast, from collection metadata) for the progress bar
  const estimates = await Promise.all(
    selected.map((name) => database.collection(name).estimatedDocumentCount().catch(() => 0))
  );

  assertIdle(); // re-check: another job may have started while we awaited
  activeJob = "backup";

  const job = {
    id: ++jobSeq,
    type,
    status: "running",
    startedBy: userId ? String(userId) : null,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    folder: null,
    totalDocuments: estimates.reduce((a, b) => a + b, 0),
    processedDocuments: 0,
    bytesWritten: 0,
    collections: selected.map((name, i) => ({ collection: name, total: estimates[i], done: 0, status: "pending" })),
    result: null,
    error: null,
  };
  backupJob = job;

  const done = (async () => {
    try {
      const manifest = await writeBackup({ selected, type, userId, database, job });
      job.status = "completed";
      job.result = manifest;
      // A failing follow-up (e.g. audit log) doesn't undo a finished backup
      try {
        await onComplete?.(manifest);
      } catch (err) {
        console.error("Backup onComplete failed:", err);
      }
      return manifest;
    } catch (error) {
      job.status = "failed";
      job.error = error.message || "Backup failed";
      throw error;
    } finally {
      job.finishedAt = new Date().toISOString();
      activeJob = null;
    }
  })();
  // Callers that only start the job must not crash on an unhandled rejection
  done.catch(() => {});

  return { job: jobSnapshot(job), done };
};

/** Run a whole backup and wait for it (daily job, scripts). */
export const createBackup = async (options) => {
  const { done } = await startBackup(options);
  return done;
};

// ---------- List / delete ----------

export const listBackups = () => {
  if (!fs.existsSync(BACKUP_DIR)) return [];

  return fs
    .readdirSync(BACKUP_DIR, { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && FOLDER_PATTERN.test(entry.name) && entry.name !== runningFolder()
    )
    .map((entry) => {
      const manifest = readManifest(entry.name);
      const counts = manifest.collections.map((c) => c.count);
      return {
        ...manifest,
        sizeBytes: folderSize(resolveBackupPath(entry.name)),
        totalDocuments: counts.every((c) => c != null) ? counts.reduce((a, b) => a + b, 0) : null,
      };
    })
    // Empty folders (e.g. from failed runs under the old code) are not real backups
    .filter((backup) => backup.collections.length > 0)
    .sort((a, b) => b.folder.localeCompare(a.folder));
};

/**
 * Files of a finished backup for a zip download, with a friendly name
 * based on when it was taken, e.g. "backups_11292026_1030PM".
 * Returns { name, files: [{ path, name }] }.
 */
export const getBackupArchive = (folder) => {
  assertFolderName(folder);
  const folderPath = resolveBackupPath(folder);
  if (!fs.existsSync(folderPath)) throw new BackupError(404, "Backup not found");
  if (folder === runningFolder()) throw new BackupError(409, "This backup is still running");

  const manifest = readManifest(folder);
  const when = manifest.createdAt ? moment(manifest.createdAt) : moment();
  const name = `backups_${when.tz(TIMEZONE).format("MMDDYYYY_hhmmA")}`;

  const files = manifest.collections
    .map(({ file }) => resolveBackupPath(file))
    .filter((filePath) => fs.existsSync(filePath))
    .map((filePath) => ({ path: filePath, name: path.basename(filePath) }));
  if (files.length === 0) throw new BackupError(404, "This backup has no files");

  return { name, files };
};

export const deleteBackup = (folder) => {
  assertFolderName(folder);
  const folderPath = resolveBackupPath(folder);
  if (!fs.existsSync(folderPath)) throw new BackupError(404, "Backup not found");
  if (folder === runningFolder()) throw new BackupError(409, "This backup is still running");
  fs.rmSync(folderPath, { recursive: true, force: true });
};

// ---------- Restore ----------

// Copy secondary indexes (unique ones included) from one collection to another
const copyIndexes = async (database, fromName, toName) => {
  const exists = (await database.listCollections({ name: fromName }).toArray()).length > 0;
  if (!exists) return;

  const indexes = await database.collection(fromName).indexes();
  for (const { key, name, v, ns, ...options } of indexes) {
    if (name === "_id_") continue;
    await database.collection(toName).createIndex(key, { name, ...options });
  }
};

// Load one backup file into a collection, replacing its contents.
// Data goes into a temporary collection first and is swapped in with a single
// rename, so a failure part-way leaves the live collection untouched.
const restoreCollection = async (database, name, filePath) => {
  const docs = EJSON.parse(fs.readFileSync(filePath, "utf-8"), { relaxed: false });
  if (!Array.isArray(docs)) throw new Error(`${path.basename(filePath)} is not a backup array`);

  const tempName = `${name}__restore_${Date.now()}`;
  await database.createCollection(tempName);
  try {
    const temp = database.collection(tempName);
    for (let i = 0; i < docs.length; i += RESTORE_BATCH_SIZE) {
      await temp.insertMany(docs.slice(i, i + RESTORE_BATCH_SIZE), { ordered: true });
    }
    await copyIndexes(database, name, tempName);
    await temp.rename(name, { dropTarget: true });
    return docs.length;
  } catch (error) {
    await database.collection(tempName).drop().catch(() => {});
    throw error;
  }
};

/**
 * Restore collections from a backup into the app database.
 * A "pre-restore" backup of the same collections is taken first so the
 * restore can be undone by restoring that backup.
 */
export const restoreBackup = ({ folder, collections, userId = null, db }) =>
  runExclusive("restore", async () => {
    assertFolderName(folder);
    const database = getDb(db);
    if (!fs.existsSync(resolveBackupPath(folder))) throw new BackupError(404, "Backup not found");

    const available = readManifest(folder).collections;
    const wanted =
      !Array.isArray(collections) || collections.includes("all")
        ? available.map((c) => c.collection)
        : collections;

    const blocked = wanted.filter((name) => RESTORE_BLOCKED.has(name));
    if (blocked.length && Array.isArray(collections) && !collections.includes("all")) {
      throw new BackupError(400, `These collections cannot be restored: ${blocked.join(", ")}`);
    }

    const targets = available.filter(
      (c) => wanted.includes(c.collection) && !RESTORE_BLOCKED.has(c.collection)
    );
    if (targets.length === 0) {
      throw new BackupError(400, "No restorable collections selected from this backup");
    }

    // Safety net: back up current data for these collections first
    const existing = await listCollectionNames(database);
    const toSave = targets.map((t) => t.collection).filter((name) => existing.includes(name));
    const preRestore = toSave.length
      ? await createBackupUnlocked({ collections: toSave, type: BackupTypeEnum.PRE_RESTORE, userId, db: database })
      : null;

    const restored = [];
    const failed = [];
    for (const { collection, file } of targets) {
      try {
        const count = await restoreCollection(database, collection, resolveBackupPath(file));
        restored.push({ collection, count });
      } catch (error) {
        failed.push({ collection, reason: error.message });
      }
    }

    return { folder, restored, failed, preRestoreBackup: preRestore?.folder ?? null };
  });
