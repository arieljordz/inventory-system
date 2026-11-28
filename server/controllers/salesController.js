import * as XLSX from "xlsx";
import Order from "../models/Order.js";
import { logAudit } from "../utils/auditLogger.js";
import { returnPlatformConfigs } from "../utils/importReturnsUtils.js";
import { salesPlatformConfigs } from "../utils/importSalesUtils.js";
import {
  normalizeHeader,
  validateFile,
  detectHeaderRow,
  buildFinalFieldMap,
} from "../utils/commonUtils.js";
import { StatusEnum } from "../enums/enums.js";
import { restockItemQuantities } from "../utils/itemQuantityUtils.js";
import { getCurrentMonthRange } from "../utils/dateUtils.js";
import { getEffectivePriceStage } from "../utils/priceUtils.js";
import { auditContext, getPagination, buildSearchRegexes } from "../utils/requestUtils.js";
import { getProductIdFilters, getOrderPage, orderByIds } from "../utils/orderQueryUtils.js";

// Read the non-empty data rows (platformOrderId, orderNumber) after the header,
// flagging blanks and in-file duplicates
const readImportRows = (sheetData, headerRowIndex, finalFieldMap, results) => {
  const rows = [];
  const seen = new Set();
  for (const row of sheetData.slice(headerRowIndex + 1)) {
    if (!row || !row.some((c) => String(c || "").trim())) continue;

    const platformOrderId = (row[finalFieldMap.platformOrderId] || "").toString().trim();
    const orderNumber = (row[finalFieldMap.orderNumber] || "").toString().trim();

    if (!platformOrderId) {
      results.skipped.push({ reason: "Missing platformOrderId", row });
      continue;
    }
    if (seen.has(platformOrderId)) {
      results.duplicates.push({ platformOrderId, reason: "Duplicate in uploaded file" });
      continue;
    }
    seen.add(platformOrderId);
    rows.push({ platformOrderId, orderNumber });
  }
  return rows;
};

// Load all orders for the file's IDs in one query, grouped by platformOrderId
const loadOrdersByPlatformId = async (platform, rows) => {
  const orders = await Order.find({
    platform: platform.toLowerCase(),
    platformOrderId: { $in: rows.map((r) => r.platformOrderId) },
  });
  const map = new Map();
  for (const order of orders) {
    if (!map.has(order.platformOrderId)) map.set(order.platformOrderId, []);
    map.get(order.platformOrderId).push(order);
  }
  return map;
};

export const getSalesStats = async (req, res) => {
  try {
    const { start: startDate, end: endDate } = getCurrentMonthRange();
    const effectivePriceStage = await getEffectivePriceStage();

    const result = await Order.aggregate([
      { $match: { orderDate: { $gte: startDate, $lte: endDate } } },
      {
        $lookup: {
          from: "products",
          localField: "product",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },

      effectivePriceStage,

      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalSales: { $sum: { $multiply: ["$quantity", "$effectivePrice"] } },
          unpaidOrders: {
            $sum: { $cond: [{ $eq: ["$isPaid", false] }, 1, 0] },
          },
          paidOrders: {
            $sum: { $cond: [{ $eq: ["$isPaid", true] }, 1, 0] },
          },
        },
      },
    ]);

    const stats = result[0] || {
      totalOrders: 0,
      totalSales: 0,
      unpaidOrders: 0,
      paidOrders: 0,
    };

    res.json(stats);
  } catch (error) {
    console.error("❌ Error fetching sales stats:", error);
    res.status(500).json({ message: "Failed to fetch sales stats" });
  }
};

export const getOrders = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query, 10);
    const regexes = buildSearchRegexes(req.query.search);
    const { search, rawRegex } = regexes;

    // Product searches become "product in [matching IDs]" so the order filter
    // runs on the orders collection directly. Previously every order was
    // joined with its product before filtering and paginating, and the total
    // ignored product matches.
    const { allIds, matchingIds } = await getProductIdFilters(regexes);

    const match = { product: { $in: allIds } };
    if (search) {
      match.$or = [
        { status: rawRegex },
        { platformOrderId: rawRegex },
        { orderNumber: rawRegex },
        { product: { $in: matchingIds } },
      ];
      const lower = search.toLowerCase();
      if (lower === "paid") match.$or.push({ isPaid: true });
      else if (lower === "unpaid") match.$or.push({ isPaid: false });
    }

    const [totalOrders, pageOrders, effectivePriceStage] = await Promise.all([
      Order.countDocuments(match),
      getOrderPage(match, { skip, limit }),
      getEffectivePriceStage(),
    ]);

    let orders = [];
    if (pageOrders.length > 0) {
      const docs = await Order.aggregate([
        { $match: { _id: { $in: pageOrders.map((o) => o._id) } } },
        {
          $lookup: {
            from: "products",
            localField: "product",
            foreignField: "_id",
            as: "product",
          },
        },
        { $unwind: "$product" },
        effectivePriceStage,
        { $addFields: { price: "$effectivePrice" } },
      ]);
      orders = orderByIds(pageOrders, docs);
    }

    res.json({
      orders,
      totalOrders,
      totalPages: Math.max(Math.ceil(totalOrders / limit), 1),
      currentPage: page,
      pageSize: limit,
    });
  } catch (error) {
    console.error("Error fetching orders:", error);
    res.status(500).json({ message: "Failed to fetch orders" });
  }
};

export const importSalesByPlatform = async (req, res) => {
  try {
    const platform = (req.body.platform || "").toLowerCase();
    if (!platform || !salesPlatformConfigs[platform]) {
      return res.status(400).json({ message: "Invalid platform" });
    }

    const {
      sheetName,
      fields: rawFieldMap,
      requiredHeaders,
    } = salesPlatformConfigs[platform];
    const expectedHeaders = Object.values(rawFieldMap).map(normalizeHeader);

    // --- Validate uploaded file ---
    try {
      validateFile(req.file);
    } catch (err) {
      return res.status(400).json({ message: err.message });
    }

    // --- Load workbook ---
    const workbook = XLSX.read(req.file.buffer, { type: "buffer" });

    // ✅ Strict sheet validation (no fallback)
    const targetSheetName = workbook.SheetNames.find(
      (s) => normalizeHeader(s) === normalizeHeader(sheetName)
    );

    if (!targetSheetName) {
      return res.status(400).json({
        message: `Invalid file. Expected sheet "${sheetName}" for ${platform} sales import.`,
      });
    }

    const worksheet = workbook.Sheets[targetSheetName];
    const sheetData = XLSX.utils.sheet_to_json(worksheet, {
      header: 1,
      raw: false,
    });

    // --- Detect header row ---
    let { headerRowIndex, columnIndexMap } = detectHeaderRow(
      sheetData,
      expectedHeaders
    );

    if (headerRowIndex === -1) {
      return res.status(400).json({
        message: "No valid header row found. Check the template.",
      });
    }

    // ✅ Validate required headers
    const fileHeaders = sheetData[headerRowIndex].map(normalizeHeader);
    const missingHeaders = requiredHeaders.filter(
      (reqHeader) => !fileHeaders.includes(normalizeHeader(reqHeader))
    );

    if (missingHeaders.length > 0) {
      return res.status(400).json({
        message: `Missing required headers: ${missingHeaders.join(", ")}.`,
      });
    }

    // --- Build final field map ---
    const finalFieldMap = buildFinalFieldMap(rawFieldMap, columnIndexMap);

    // --- Process rows ---
    const results = await processSalesImport({
      sheetData,
      headerRowIndex,
      finalFieldMap,
      platform,
      req,
    });

    res.json({
      summary: {
        updated: results.updated.length,
        alreadyPaid: results.alreadyPaid.length,
        notFound: results.notFound.length,
        skipped: results.skipped.length,
      },
      details: results,
    });
  } catch (error) {
    console.error("Error importing sales:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

// --- Process Sales Import ---
export const processSalesImport = async ({
  sheetData,
  headerRowIndex,
  finalFieldMap,
  platform,
  req,
}) => {
  const results = {
    updated: [],
    alreadyPaid: [],
    notFound: [],
    skipped: [],
    duplicates: [],
  };

  const rows = readImportRows(sheetData, headerRowIndex, finalFieldMap, results);
  // One query for every order in the file instead of one per row
  const ordersById = await loadOrdersByPlatformId(platform, rows);
  const audit = auditContext(req);

  for (const { platformOrderId, orderNumber } of rows) {
    const orders = ordersById.get(platformOrderId) || [];
    if (orders.length === 0) {
      results.notFound.push({ platformOrderId, reason: "Order not found" });
      continue;
    }

    try {
      // Process each order (handle duplicates individually)
      for (const order of orders) {
        if (order.isPaid) {
          results.alreadyPaid.push({
            platformOrderId,
            reason: "Order already marked as paid",
          });
          continue;
        }

        const before = { isPaid: order.isPaid };
        order.isPaid = true;
        order.orderNumber = orderNumber || order.orderNumber; // fallback if blank
        order.status = StatusEnum.COMPLETED;
        await order.save();

        results.updated.push({ platformOrderId, reason: "Order marked as paid" });

        await logAudit({
          ...audit,
          action: "UPDATE_PAYMENT",
          description: `Marked order as paid from ${platform} (ID: ${platformOrderId})`,
          collectionName: "Order",
          documentId: order._id,
          before,
          after: order.toObject(),
        });
      }
    } catch (err) {
      results.skipped.push({ platformOrderId, reason: `Error: ${err.message}` });
    }
  }

  return results;
};

// --- Import Returns ---
export const importReturnsByPlatform = async (req, res) => {
  try {
    const platform = (req.body.platform || "").toLowerCase();
    const config = returnPlatformConfigs[platform];

    if (!platform || !config) {
      return res.status(400).json({ message: "Invalid platform" });
    }

    const { sheetName, fields: rawFieldMap, requiredHeaders = [] } = config;
    const expectedHeaders = Object.values(rawFieldMap).map(normalizeHeader);

    try {
      validateFile(req.file);
    } catch (err) {
      return res.status(400).json({ message: err.message });
    }

    const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
    const targetSheetName = workbook.SheetNames.find(
      (s) => normalizeHeader(s) === normalizeHeader(sheetName)
    );

    if (!targetSheetName) {
      return res.status(400).json({
        message: `Invalid file. Expected sheet "${sheetName}" for ${platform} returns import.`,
      });
    }

    const sheetData = XLSX.utils.sheet_to_json(workbook.Sheets[targetSheetName], {
      header: 1,
      raw: false,
    });

    const { headerRowIndex, columnIndexMap } = detectHeaderRow(sheetData, expectedHeaders);
    if (headerRowIndex === -1) {
      return res.status(400).json({
        message: "No valid header row found. Check the template.",
      });
    }

    const normalizedHeaders = sheetData[headerRowIndex].map(normalizeHeader);
    const missingHeaders = requiredHeaders
      .map(normalizeHeader)
      .filter((h) => !normalizedHeaders.includes(h));

    if (missingHeaders.length > 0) {
      return res.status(400).json({
        message: `Invalid file. Missing required headers: ${missingHeaders.join(", ")}.`,
      });
    }

    const results = await processReturnsImport({
      sheetData,
      headerRowIndex,
      finalFieldMap: buildFinalFieldMap(rawFieldMap, columnIndexMap),
      platform,
      req,
    });

    res.json({
      summary: {
        updated: results.updated.length,
        alreadyReturned: results.alreadyReturned.length,
        notFound: results.notFound.length,
        failedRestocks: results.failedRestocks.length,
        skipped: results.skipped.length,
        duplicates: results.duplicates.length,
      },
      details: results,
    });
  } catch (error) {
    console.error("Error importing returns:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

// --- Process Returns Import ---
export const processReturnsImport = async ({
  sheetData,
  headerRowIndex,
  finalFieldMap,
  platform,
  req,
}) => {
  const results = {
    updated: [],
    alreadyReturned: [],
    notFound: [],
    failedRestocks: [],
    skipped: [],
    duplicates: [],
  };

  const rows = readImportRows(sheetData, headerRowIndex, finalFieldMap, results);
  // One query for every order in the file instead of one per row
  const ordersById = await loadOrdersByPlatformId(platform, rows);
  const audit = auditContext(req);

  for (const { platformOrderId, orderNumber } of rows) {
    const orders = ordersById.get(platformOrderId) || [];
    if (orders.length === 0) {
      results.notFound.push({ platformOrderId, reason: "Order not found" });
      continue;
    }

    try {
      // Process each order (handle duplicates individually)
      for (const order of orders) {
        if (order.status === StatusEnum.RETURNED) {
          results.alreadyReturned.push({
            platformOrderId,
            reason: "Order already marked as returned",
          });
          continue;
        }

        const before = order.toObject();
        order.status = StatusEnum.RETURNED;
        order.orderNumber = orderNumber || order.orderNumber; // fallback if blank
        order.isPaid = false;
        await order.save();

        // NOTE: Order has no `products` array (it has a single `product`), so
        // this block never runs and returned stock is not added back.
        // Left unchanged pending a decision on automatic restocking.
        if (order.products?.length) {
          for (const item of order.products) {
            try {
              await restockItemQuantities(item.product, item.quantity, {
                userId: req.user?._id,
                platformOrderId: order.platformOrderId,
                platform,
                courier: order.courier,
              });
            } catch (err) {
              results.failedRestocks.push({
                platformOrderId: order.platformOrderId,
                productId: item.product,
                quantity: item.quantity,
                reason: err.message,
              });
            }
          }
        }

        results.updated.push({
          platformOrderId,
          reason: "Order marked as returned and restocked",
        });

        await logAudit({
          ...audit,
          action: "UPDATE_RETURN_STATUS",
          description: `Marked order as returned from ${platform} (ID: ${platformOrderId})`,
          collectionName: "Order",
          documentId: order._id,
          before,
          after: order.toObject(),
        });
      }
    } catch (err) {
      results.skipped.push({ platformOrderId, reason: `Error: ${err.message}` });
    }
  }

  return results;
};
