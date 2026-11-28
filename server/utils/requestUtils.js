// utils/requestUtils.js
import { escapeRegex, normalizeString, normalizeText } from "./commonUtils.js";

// Common audit metadata taken from the request
export const auditContext = (req) => ({
  user: req.user?._id || null,
  ip: req.ip,
  userAgent: req.headers["user-agent"],
});

// Parse ?page & ?limit with sane bounds
export const getPagination = (query, defaultLimit = 10, maxLimit = 100) => {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || defaultLimit, 1), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
};

// Build case-insensitive regexes for a raw search term and its normalized form
export const buildSearchRegexes = (rawSearch = "") => {
  const search = normalizeText(String(rawSearch).trim());
  return {
    search,
    rawRegex: new RegExp(escapeRegex(search), "i"),
    normalizedRegex: new RegExp(escapeRegex(normalizeString(search)), "i"),
  };
};

// Start/end of "today" in Manila as Date objects
export const getTodayRange = (moment) => ({
  start: moment.tz("Asia/Manila").startOf("day").toDate(),
  end: moment.tz("Asia/Manila").endOf("day").toDate(),
});

// Sum quantities per movement type ({ IN, OUT }) for a movement collection
export const sumMovementsByType = async (Model, typeField, match) => {
  const rows = await Model.aggregate([
    { $match: match },
    { $group: { _id: `$${typeField}`, total: { $sum: "$quantity" } } },
  ]);
  const totals = { IN: 0, OUT: 0 };
  for (const r of rows) totals[r._id] = r.total;
  return totals;
};

// Count + total quantity of documents matching a filter
export const countAndSumQuantity = async (Model, match) => {
  const [row] = await Model.aggregate([
    { $match: match },
    { $group: { _id: null, count: { $sum: 1 }, quantity: { $sum: "$quantity" } } },
  ]);
  return { count: row?.count || 0, quantity: row?.quantity || 0 };
};
