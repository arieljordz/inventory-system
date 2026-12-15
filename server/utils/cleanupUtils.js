// utils/cleanupUtils.js
// Admin data cleanup: delete records from a collection by date range or _id.
//
// Flow: preview (read-only) → execute. A preview returns a signed token that
// binds the exact criteria, the matching record count and the admin. Execute
// only runs with a valid, recent token whose criteria and count still match,
// so nothing can be deleted without a preview of exactly what goes.
import crypto from "crypto";
import moment from "moment-timezone";
import mongoose from "mongoose";
import { BackupError, listCollectionNames, runExclusive } from "./backupUtils.js";

const TIMEZONE = "Asia/Manila";
const PREVIEW_TTL_MS = 15 * 60 * 1000;
const DATE_FIELD_SAMPLE = 200;
const DELETE_BATCH_SIZE = 1000;
const MAX_PAGE_SIZE = 50;

// Password hashes never go to the preview table (older user audit logs
// stored full user documents in before/after)
const PREVIEW_HIDDEN_FIELDS = {
  users: { password: 0 },
  auditlogs: { "before.password": 0, "after.password": 0 },
};

export const CleanupMethodEnum = Object.freeze({ DATE: "date", ID: "id" });

const getDb = (db) => db || mongoose.connection.db;
const fail = (status, message) => new BackupError(status, message);

// ---------- Collections & fields ----------

const assertCollection = async (database, collection) => {
  if (typeof collection !== "string" || !(await listCollectionNames(database)).includes(collection)) {
    throw fail(400, "Select a valid collection");
  }
};

/**
 * Top-level fields that hold dates, found by sampling recent documents.
 * Only these can be used for date-range cleanup (also stops field-name
 * injection such as "$where").
 */
export const getDateFields = async (collection, db) => {
  const database = getDb(db);
  await assertCollection(database, collection);

  const sample = await database
    .collection(collection)
    .find({})
    .sort({ _id: -1 })
    .limit(DATE_FIELD_SAMPLE)
    .toArray();

  const fields = new Set();
  for (const doc of sample) {
    for (const [key, value] of Object.entries(doc)) {
      if (value instanceof Date && !key.startsWith("$")) fields.add(key);
    }
  }

  // Common timestamps first, then the rest alphabetically
  const preferred = ["createdAt", "updatedAt"];
  return [
    ...preferred.filter((f) => fields.has(f)),
    ...[...fields].filter((f) => !preferred.includes(f)).sort(),
  ];
};

// ---------- Criteria ----------

const parseDay = (value, label) => {
  const day = moment.tz(value, "YYYY-MM-DD", true, TIMEZONE);
  if (!day.isValid()) throw fail(400, `${label} must be a valid date (YYYY-MM-DD)`);
  return day;
};

/**
 * Validate raw input and build { criteria, filter, sort }.
 * `criteria` is the normalized form that gets signed; `filter` is the query.
 */
export const buildCleanupQuery = async (input = {}, db) => {
  const database = getDb(db);
  const { collection, method } = input;
  await assertCollection(database, collection);

  if (method === CleanupMethodEnum.ID) {
    const id = String(input.documentId ?? "").trim();
    if (!/^[a-f\d]{24}$/i.test(id) || !mongoose.Types.ObjectId.isValid(id)) {
      throw fail(400, "Enter a valid MongoDB ObjectId (24 hex characters)");
    }
    return {
      criteria: { collection, method, documentId: id.toLowerCase() },
      filter: { _id: new mongoose.Types.ObjectId(id) },
      sort: { _id: 1 },
    };
  }

  if (method === CleanupMethodEnum.DATE) {
    const { dateField, startDate, endDate } = input;
    if (!startDate || !endDate) throw fail(400, "Select both a start date and an end date");

    const dateFields = await getDateFields(collection, database);
    if (!dateFields.includes(dateField)) {
      throw fail(400, "Select a date field that exists in this collection");
    }

    const start = parseDay(startDate, "Start date");
    const end = parseDay(endDate, "End date");
    if (end.isBefore(start)) throw fail(400, "End date cannot be earlier than start date");

    // Whole days in Manila time, inclusive
    const from = start.clone().startOf("day").toDate();
    const to = end.clone().endOf("day").toDate();
    return {
      criteria: { collection, method, dateField, startDate: start.format("YYYY-MM-DD"), endDate: end.format("YYYY-MM-DD") },
      filter: { [dateField]: { $gte: from, $lte: to } },
      sort: { [dateField]: -1, _id: -1 },
    };
  }

  throw fail(400, "Choose a cleanup method: date range or document ID");
};

// ---------- Preview token ----------

const signingKey = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not configured");
  return crypto.createHash("sha256").update(`cleanup-preview:${secret}`).digest();
};

const sign = (payload) =>
  crypto.createHmac("sha256", signingKey()).update(JSON.stringify(payload)).digest("hex");

const tokenPayload = (criteria, count, userId, issuedAt) => ({
  ...criteria,
  count,
  userId: userId ? String(userId) : null,
  issuedAt,
});

// ---------- Display ----------

// Convert BSON values to plain JSON for the preview table
const toPlain = (value) => {
  if (value === null || value === undefined) return value ?? null;
  if (value instanceof Date) return value.toISOString();
  if (value instanceof mongoose.Types.ObjectId) return value.toHexString();
  if (Array.isArray(value)) return value.map(toPlain);
  if (value?._bsontype) {
    return value._bsontype === "Binary" ? `<binary ${value.length()} bytes>` : value.toString();
  }
  if (typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toPlain(v)]));
  }
  return value;
};

// ---------- Preview (read-only) ----------

export const previewCleanup = async (input, { userId, page = 1, limit = 20, db } = {}) => {
  const database = getDb(db);
  const { criteria, filter, sort } = await buildCleanupQuery(input, database);

  const pageNum = Math.max(parseInt(page) || 1, 1);
  const pageSize = Math.min(Math.max(parseInt(limit) || 20, 1), MAX_PAGE_SIZE);
  const collection = database.collection(criteria.collection);

  // Only reads: countDocuments + find
  const [totalCount, docs] = await Promise.all([
    collection.countDocuments(filter),
    collection
      .find(filter, { projection: PREVIEW_HIDDEN_FIELDS[criteria.collection] })
      .sort(sort)
      .skip((pageNum - 1) * pageSize)
      .limit(pageSize)
      .toArray(),
  ]);

  const issuedAt = Date.now();
  return {
    criteria,
    totalCount,
    page: pageNum,
    pageSize,
    totalPages: Math.max(Math.ceil(totalCount / pageSize), 1),
    records: docs.map(toPlain),
    previewToken: totalCount > 0 ? sign(tokenPayload(criteria, totalCount, userId, issuedAt)) : null,
    issuedAt,
    expiresAt: issuedAt + PREVIEW_TTL_MS,
  };
};

// ---------- Execute ----------

export const executeCleanup = (input, { previewToken, issuedAt, expectedCount, userId, db } = {}) =>
  runExclusive("cleanup", async () => {
    const database = getDb(db);
    const { criteria, filter } = await buildCleanupQuery(input, database);

    // 1. Must come from a preview of exactly these criteria, by this admin
    const count = Number(expectedCount);
    const issued = Number(issuedAt);
    if (!previewToken || !Number.isInteger(count) || count < 1 || !Number.isFinite(issued)) {
      throw fail(400, "Run Select First (preview) before cleanup");
    }
    const expected = Buffer.from(sign(tokenPayload(criteria, count, userId, issued)), "hex");
    const given = Buffer.from(String(previewToken), "hex");
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
      throw fail(400, "The cleanup criteria do not match the preview. Run Select First again.");
    }
    if (Date.now() - issued > PREVIEW_TTL_MS) {
      throw fail(409, "The preview has expired. Run Select First again.");
    }

    const collection = database.collection(criteria.collection);

    // 2. Data must not have changed since the preview
    const current = await collection.countDocuments(filter);
    if (current !== count) {
      throw fail(
        409,
        `Matching records changed since the preview (${count} → ${current}). Run Select First again.`
      );
    }

    // 3. Never delete the admin's own account
    if (criteria.collection === "users" && userId) {
      const self = await collection.countDocuments({ $and: [filter, { _id: new mongoose.Types.ObjectId(String(userId)) }] });
      if (self) throw fail(400, "This cleanup would delete your own account. Adjust the criteria.");
    }

    // 4. Delete in batches, never more than the previewed count
    let deleted = 0;
    while (deleted < count) {
      const ids = await collection
        .find(filter, { projection: { _id: 1 } })
        .limit(Math.min(DELETE_BATCH_SIZE, count - deleted))
        .map((d) => d._id)
        .toArray();
      if (ids.length === 0) break;
      const result = await collection.deleteMany({ $and: [filter, { _id: { $in: ids } }] });
      deleted += result.deletedCount;
      if (result.deletedCount === 0) break;
    }

    return { criteria, expectedCount: count, deletedCount: deleted };
  });

// Human-readable summary for audit logs and messages
export const describeCriteria = (criteria) =>
  criteria.method === CleanupMethodEnum.ID
    ? `${criteria.collection} where _id = ${criteria.documentId}`
    : `${criteria.collection} where ${criteria.dateField} is ${criteria.startDate} to ${criteria.endDate}`;
