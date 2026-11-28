import XLSX from "xlsx";
import Product from "../models/Product.js";
import Order from "../models/Order.js";
import { PlatformEnum } from "../enums/enums.js";
import {
  normalizeString,
  normalizeText,
  parseOrderDate,
  normalizeHeader,
  validateFile,
  detectHeaderRow,
  buildFinalFieldMap,
} from "../utils/commonUtils.js";
import {
  orderPlatformConfigs,
  handleReimportOrder,
  handleNewOrder,
} from "../utils/importOrdersUtils.js";
import { getCurrentMonthRange } from "../utils/dateUtils.js";
import { getEffectivePriceStage } from "../utils/priceUtils.js";
import { getPagination, buildSearchRegexes } from "../utils/requestUtils.js";

export const getAllOrders = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query, 5);
    const { search, rawRegex, normalizedRegex } = buildSearchRegexes(req.query.search);

    // Step 1: product IDs matching the search (orders are also searchable by product)
    const matchingProductIds = search
      ? await Order.db.collection("products").distinct("_id", {
          $or: [
            { normalizedName: normalizedRegex },
            { normalizedVariant: normalizedRegex },
            { sku: rawRegex },
            { description: rawRegex },
          ],
        })
      : [];

    const orderConditions = [
      { status: rawRegex },
      { platformOrderId: rawRegex },
      { orderNumber: rawRegex },
    ];
    if (matchingProductIds.length > 0) {
      orderConditions.push({ product: { $in: matchingProductIds } });
    }
    const match = search ? { $or: orderConditions } : {};

    // Step 2: count, current page IDs and price mode are independent → parallel
    const [totalOrders, pageOrders, effectivePriceStage] = await Promise.all([
      Order.countDocuments(match),
      Order.find(match)
        .select("_id")
        .sort({ orderDate: -1 })
        .hint({ orderDate: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      getEffectivePriceStage(),
    ]);

    // Step 3: enrich only the current page with product info + effective price
    let orders = [];
    if (pageOrders.length > 0) {
      const enrichedOrders = await Order.aggregate([
        { $match: { _id: { $in: pageOrders.map((o) => o._id) } } },
        {
          $lookup: {
            from: "products",
            localField: "product",
            foreignField: "_id",
            pipeline: [
              { $project: { name: 1, sku: 1, normalizedVariant: 1, description: 1, price: 1 } },
            ],
            as: "product",
          },
        },
        { $unwind: "$product" },
        effectivePriceStage,
        {
          $project: {
            _id: 1,
            orderNumber: 1,
            platform: 1,
            platformOrderId: 1,
            quantity: 1,
            status: 1,
            isPaid: 1,
            orderDate: 1,
            productId: "$product._id",
            productName: "$product.name",
            productSku: "$product.sku",
            productVariant: "$product.normalizedVariant",
            productDescription: "$product.description",
            price: "$effectivePrice",
          },
        },
      ]);

      // Keep the orderDate sort from the page query
      const byId = new Map(enrichedOrders.map((o) => [String(o._id), o]));
      orders = pageOrders.map((o) => byId.get(String(o._id))).filter(Boolean);
    }

    res.status(200).json({
      orders,
      totalOrders,
      totalPages: Math.max(Math.ceil(totalOrders / limit), 1),
      currentPage: page,
      pageSize: limit,
    });
  } catch (error) {
    console.error("Get Orders Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// --- Import handler ---
export const importOrdersByPlatform = async (req, res) => {
  try {
    const platform = (req.body.platform || "").toLowerCase();
    if (!platform || !orderPlatformConfigs[platform])
      return res.status(400).json({ message: "Invalid platform" });

    const { fieldMap: rawFieldMap, sheetName } = orderPlatformConfigs[platform];
    const expectedHeaders = Object.values(rawFieldMap).map(normalizeHeader);

    try {
      validateFile(req.file);
    } catch (err) {
      return res.status(400).json({ message: err.message });
    }

    const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
    const worksheet = workbook.Sheets[sheetName || workbook.SheetNames[0]];
    const sheetData = XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: false });

    // Detect the header row and map fields to column indexes
    let { headerRowIndex, columnIndexMap } = detectHeaderRow(sheetData, expectedHeaders);
    if (headerRowIndex === -1) headerRowIndex = 0; // fallback

    const finalFieldMap = buildFinalFieldMap(rawFieldMap, columnIndexMap);

    const missingFields = Object.keys(rawFieldMap).filter((k) => !(k in finalFieldMap));
    if (missingFields.length > 0) {
      return res.status(400).json({
        message: `Missing required columns: ${missingFields.join(", ")}`,
      });
    }

    // Extract non-empty rows
    const rows = [];
    for (let r = headerRowIndex + 1; r < sheetData.length; r++) {
      const row = sheetData[r];
      if (!row || !row.some((cell) => String(cell || "").trim())) continue;

      const rowData = {};
      for (const [key, colIndex] of Object.entries(finalFieldMap)) {
        rowData[key] = (row[colIndex] || "").toString().trim();
      }
      rows.push(rowData);
    }

    console.log(`🚀 Processing ${rows.length} rows for ${platform}`);

    const processResults = await processOrdersImport(rows, platform, req);
    res.status(201).json(processResults);
  } catch (error) {
    console.error("🔥 Import error:", error);
    res.status(500).json({ message: error.message || "Failed to import orders" });
  }
};

// --- Modular row processor (platform-agnostic) ---
// Rows are processed one at a time on purpose: each row changes stock that the
// next row's checks depend on.
export const processOrdersImport = async (rows, platform, req) => {
  const results = { imported: [], skipped: [] };

  for (const row of rows) {
    try {
      const platformOrderId = row.platformOrderId;
      const orderNumber = row.orderNumber;
      const name = normalizeText(row.name);
      const courier = normalizeText(row.courier);
      const variant = normalizeText(row.variant || "Default");
      const quantity = parseInt(row.quantity) || 0;
      const price = parseFloat(row.price) || 0;
      const orderDate = parseOrderDate(row.orderDate);

      if (!platformOrderId || !name || !courier || quantity <= 0) {
        results.skipped.push({
          platformOrderId: platformOrderId || "N/A",
          reason: "Invalid row data",
        });
        continue;
      }

      const product = await Product.findOne({
        normalizedName: normalizeString(name),
        normalizedVariant: normalizeString(variant),
      });

      if (!product) {
        results.skipped.push({ platformOrderId, reason: "Product not found" });
        continue;
      }

      // Uses the { product, platform, platformOrderId } index
      const existingOrder = await Order.findOne({
        product: product._id,
        platform,
        platformOrderId,
      });

      const orderArgs = { product, quantity, price, platform, platformOrderId, orderNumber, courier, req };
      const result = existingOrder
        ? await handleReimportOrder({ ...orderArgs, existingOrder })
        : await handleNewOrder({ ...orderArgs, orderDate });

      results[result.type].push(result.data);
    } catch (err) {
      results.skipped.push({
        platformOrderId: row.platformOrderId || "N/A",
        reason: `Error: ${err.message}`,
      });
    }
  }

  return {
    summary: {
      imported: results.imported.length,
      skipped: results.skipped.length,
    },
    details: results,
  };
};

const STAT_PLATFORMS = {
  [PlatformEnum.SHOPEE.toLowerCase()]: "shopee",
  [PlatformEnum.TIKTOK.toLowerCase()]: "tiktok",
  [PlatformEnum.LAZADA.toLowerCase()]: "lazada",
};

export const getOrderStatsByPlatform = async (req, res) => {
  try {
    const { start: startDate, end: endDate } = getCurrentMonthRange();

    const counts = await Order.aggregate([
      { $match: { orderDate: { $gte: startDate, $lte: endDate } } },
      { $group: { _id: "$platform", total: { $sum: 1 } } },
    ]);

    const stats = { overall: 0, shopee: 0, tiktok: 0, lazada: 0 };
    for (const entry of counts) {
      stats.overall += entry.total;
      const key = STAT_PLATFORMS[entry._id?.toLowerCase()];
      if (key) stats[key] = entry.total;
    }

    return res.status(200).json(stats);
  } catch (error) {
    console.error("❌ Error fetching monthly order stats:", error);
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};
