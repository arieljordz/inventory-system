import Product from "../models/Product.js";
import InventoryDetail from "../models/InventoryDetail.js";
import Order from "../models/Order.js";
import ItemMovement from "../models/ItemMovement.js";
import Item from "../models/Item.js";
import WalkInTransaction from "../models/WalkInTransaction.js";
import FreebiesTransaction from "../models/FreebiesTransaction.js";
import PriceAdjustment from "../models/PriceAdjustment.js";
import { NewReportTypeEnum } from "../enums/enums.js";
import { getEffectivePriceStage } from "../utils/priceUtils.js";
import { buildDateFilter } from "../utils/dateUtils.js";
import { escapeRegex, normalizeString } from "../utils/commonUtils.js";

// ---------- Filter helpers ----------
// User input is escaped so characters like "(" or "+" match literally
// instead of breaking the query.

const isSet = (value) => typeof value === "string" && value.trim() !== "";
const isSelected = (value) => isSet(value) && value.trim().toLowerCase() !== "all";

// Case-insensitive exact match (select filters)
const exactRegex = (value) => new RegExp(`^${escapeRegex(value.trim())}$`, "i");
// Case-insensitive "contains" match (text filters)
const containsRegex = (value) => new RegExp(escapeRegex(value.trim()), "i");

// Shared order filters for the Orders and Profits reports
const buildOrderFilter = ({ startDate, endDate, paymentStatus, platform, status, orderId }) => {
  const filter = buildDateFilter(startDate, endDate, "orderDate");
  if (paymentStatus && paymentStatus !== "All") filter.isPaid = paymentStatus === "paid";
  if (isSelected(platform)) filter.platform = exactRegex(platform);
  if (isSelected(status)) filter.status = exactRegex(status);
  if (isSet(orderId)) filter.platformOrderId = containsRegex(orderId);
  return filter;
};

// "(2)Item-Variant, (1)Other" for a transaction's items
const formatItemNames = (items) =>
  items
    .map(({ quantity, item }) => {
      // Deleted items used to crash the whole report
      const name = item?.name ?? "Unknown item";
      const variant = item?.variant ? `-${item.variant}` : "";
      return `(${quantity})${name}${variant}`;
    })
    .join(", ");

const sumBy = (list, key) => list.reduce((sum, entry) => sum + entry[key], 0);

// ---------- Reports ----------

export const getOrdersReport = async (filters = {}) => {
  // Only the fields the report uses (was: full orders + full products)
  const orders = await Order.find(buildOrderFilter(filters))
    .select("platform platformOrderId orderNumber quantity price status isPaid orderDate product")
    .populate({ path: "product", select: "price" })
    .sort({ orderDate: -1 })
    .lean();

  return orders.map((o) => {
    const effectivePrice = o.price ?? o.product?.price ?? 0;
    return {
      platform: o.platform,
      platformOrderId: o.platformOrderId,
      orderNumber: o.orderNumber ?? o.platformOrderId,
      quantity: o.quantity,
      price: effectivePrice,
      totalPrice: effectivePrice * o.quantity,
      status: o.status,
      paymentStatus: o.isPaid ? "Paid" : "Unpaid",
      orderDate: o.orderDate,
    };
  });
};

export const getWalkInsReport = async ({ startDate, endDate, buyerName, paymentMethod } = {}) => {
  const filter = buildDateFilter(startDate, endDate, "createdAt");
  if (isSet(buyerName)) filter.buyerName = containsRegex(buyerName);
  if (isSelected(paymentMethod)) filter.paymentMethod = exactRegex(paymentMethod);

  const rows = await WalkInTransaction.find(filter)
    .populate({ path: "items.item", select: "name variant" })
    .sort({ createdAt: -1 })
    .lean();

  return rows.map((tx) => ({
    transactionId: tx._id,
    itemName: formatItemNames(tx.items),
    quantity: sumBy(tx.items, "quantity"),
    total: sumBy(tx.items, "total"),
    buyerName: tx.buyerName,
    paymentMethod: tx.paymentMethod,
    createdAt: tx.createdAt,
  }));
};

export const getFreebiesReport = async ({ startDate, endDate, buyerName } = {}) => {
  const filter = buildDateFilter(startDate, endDate, "createdAt");
  if (isSet(buyerName)) filter.buyerName = containsRegex(buyerName);

  const rows = await FreebiesTransaction.find(filter)
    .populate({ path: "items.item", select: "name variant" })
    .sort({ createdAt: -1 })
    .lean();

  return rows.map((tx) => ({
    transactionId: tx._id,
    itemName: formatItemNames(tx.items),
    quantity: sumBy(tx.items, "quantity"),
    // NOTE: sums the unit referencePrice, not referenceTotal (price × qty),
    // so lines with quantity > 1 are under-counted. Kept as-is pending review.
    total: sumBy(tx.items, "referencePrice"),
    buyerName: tx.buyerName,
    paymentMethod: tx.paymentMethod,
    createdAt: tx.createdAt,
  }));
};

export const getProductsReport = async ({ status } = {}) => {
  const filter = isSelected(status) ? { status: exactRegex(status) } : {};
  const products = await Product.find(filter)
    .select("name sku variant quantity price status createdAt")
    .lean();

  return products.map((p) => ({
    productName: p.name,
    sku: p.sku,
    variant: p.variant,
    stock: p.quantity,
    price: p.price,
    totalPrice: (p.price ?? 0) * (p.quantity ?? 0),
    status: p.status,
    dateAdded: p.createdAt,
  }));
};

export const getProductMovementsReport = async (filters = {}) => {
  const { startDate, endDate, movementType, platform, orderId } = filters;

  const match = buildDateFilter(startDate, endDate, "createdAt");
  if (isSelected(movementType)) match.movementType = exactRegex(movementType);
  if (isSelected(platform)) match.platform = exactRegex(platform);

  // Resolve the order ID filter up front so only matching movements are
  // joined (previously every movement was joined, then filtered)
  if (isSet(orderId)) {
    match.order = {
      $in: await Order.distinct("_id", { platformOrderId: containsRegex(orderId) }),
    };
  }

  const rows = await InventoryDetail.aggregate([
    { $match: match },
    // Sort before joining: uses the createdAt index and sorts small documents
    { $sort: { createdAt: -1 } },
    { $lookup: { from: "products", localField: "product", foreignField: "_id", as: "product" } },
    { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
    { $lookup: { from: "orders", localField: "order", foreignField: "_id", as: "order" } },
    { $unwind: { path: "$order", preserveNullAndEmptyArrays: true } },
    // Keep only what the report uses
    {
      $project: {
        platform: 1,
        movementType: 1,
        quantity: 1,
        createdAt: 1,
        "product.price": 1,
        "order.price": 1,
        "order.platformOrderId": 1,
        "order.orderNumber": 1,
      },
    },
  ]);

  return rows.map((detail) => {
    const effectivePrice =
      detail.order?.price != null && detail.order?.price !== ""
        ? detail.order.price
        : detail.product?.price || 0;

    return {
      platform: detail.platform || "N/A",
      platformOrderId: detail.order?.platformOrderId || "N/A",
      orderNumber: detail.order?.orderNumber ?? detail.order?.platformOrderId,
      movementType: detail.movementType || "",
      quantity: detail.quantity || 0,
      originalPrice: effectivePrice,
      totalPrice: (detail.quantity || 0) * effectivePrice,
      transactionDate: detail.createdAt || null,
    };
  });
};

export const getItemsReport = async ({ status } = {}) => {
  const filter = isSelected(status) ? { status: exactRegex(status) } : {};
  const items = await Item.find(filter)
    .select("name variant quantity price retailPrice status createdAt")
    .lean();

  return items.map((i) => ({
    itemName: i.name,
    variant: i.variant,
    stock: i.quantity,
    originalPrice: i.price,
    retailPrice: i.retailPrice,
    totalPrice: (i.retailPrice ?? 0) * (i.quantity ?? 0),
    status: i.status,
    dateAdded: i.createdAt,
  }));
};

export const getItemMovementsReport = async ({ startDate, endDate, movementType } = {}) => {
  const filter = buildDateFilter(startDate, endDate, "createdAt");
  if (isSelected(movementType)) filter.type = exactRegex(movementType);

  const rows = await ItemMovement.find(filter)
    .select("item type quantity price totalValue balanceAfter createdAt")
    .populate({ path: "item", select: "name variant price retailPrice" })
    .sort({ createdAt: -1 })
    .lean();

  return rows.map((movement) => {
    const item = movement.item || {};
    return {
      itemName: item.name || "",
      variant: item.variant || "",
      movementType: movement.type || "",
      quantity: movement.quantity || 0,
      originalPrice: item.price || 0,
      retailPrice: item.retailPrice || 0,
      totalPrice: movement.totalValue || (movement.quantity || 0) * (movement.price || 0),
      balanceAfter: movement.balanceAfter || 0,
      transactionDate: movement.createdAt || null,
    };
  });
};

export const getOrdersWithProfitsReport = async (filters = {}) => {
  const effectivePriceStage = await getEffectivePriceStage();

  return Order.aggregate([
    { $match: buildOrderFilter(filters) },
    { $lookup: { from: "products", localField: "product", foreignField: "_id", as: "product" } },
    { $unwind: "$product" },
    effectivePriceStage,
    { $addFields: { revenue: { $multiply: ["$quantity", "$effectivePrice"] } } },
    {
      $lookup: {
        from: "items",
        localField: "product.components.item",
        foreignField: "_id",
        as: "items",
      },
    },
    {
      $addFields: {
        cost: {
          $multiply: [
            {
              $ifNull: [
                {
                  $sum: {
                    $map: {
                      input: "$product.components",
                      as: "comp",
                      in: {
                        $multiply: [
                          {
                            $ifNull: [
                              {
                                $getField: {
                                  field: "price",
                                  input: {
                                    $first: {
                                      $filter: {
                                        input: "$items",
                                        cond: { $eq: ["$$this._id", "$$comp.item"] },
                                      },
                                    },
                                  },
                                },
                              },
                              0,
                            ],
                          },
                          "$$comp.qty",
                        ],
                      },
                    },
                  },
                },
                0,
              ],
            },
            "$quantity",
          ],
        },
      },
    },
    { $addFields: { profit: { $subtract: ["$revenue", "$cost"] } } },
    {
      $project: {
        _id: 0,
        platform: 1,
        platformOrderId: 1,
        orderNumber: { $ifNull: ["$orderNumber", "$platformOrderId"] },
        status: 1,
        orderDate: 1,
        cost: 1,
        revenue: 1,
        profit: 1,
        paymentStatus: { $cond: [{ $eq: ["$isPaid", true] }, "Paid", "Unpaid"] },
      },
    },
    { $sort: { orderDate: -1 } },
  ]);
};

export const getPriceAdjustmentsReport = async (filters = {}) => {
  const { startDate, endDate, targetType, itemName, shopName } = filters;

  const match = buildDateFilter(startDate, endDate, "createdAt");
  // Previously compared a lowercased value to "All", so "All" filtered out everything
  if (isSelected(targetType)) match.targetType = exactRegex(targetType);

  const pipeline = [
    { $match: match },
    { $lookup: { from: "products", localField: "targetId", foreignField: "_id", as: "product" } },
    { $lookup: { from: "items", localField: "targetId", foreignField: "_id", as: "item" } },
    {
      $addFields: {
        target: {
          $cond: [
            { $eq: ["$targetType", "Product"] },
            { $arrayElemAt: ["$product", 0] },
            { $arrayElemAt: ["$item", 0] },
          ],
        },
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "appliedBy",
        foreignField: "_id",
        as: "appliedBy",
        pipeline: [{ $project: { email: 1 } }],
      },
    },
    { $unwind: { path: "$appliedBy", preserveNullAndEmptyArrays: true } },
  ];

  // Name/shop filters apply to the joined target
  const targetMatch = {};
  // normalizeString was used here without being imported, so this filter
  // always failed with a server error
  if (isSet(itemName)) targetMatch["target.normalizedName"] = containsRegex(normalizeString(itemName));
  if (isSet(shopName)) targetMatch["target.shopName"] = containsRegex(shopName);
  if (Object.keys(targetMatch).length) pipeline.push({ $match: targetMatch });

  pipeline.push(
    { $sort: { createdAt: -1 } },
    // Latest adjustment per target
    { $group: { _id: "$targetId", doc: { $first: "$$ROOT" } } },
    { $replaceRoot: { newRoot: "$doc" } },
    {
      $project: {
        targetType: 1,
        targetName: "$target.name",
        variant: "$target.variant",
        shopName: "$target.shopName",
        adjustmentType: 1,
        valueType: 1,
        value: 1,
        oldPrice: 1,
        newPrice: 1,
        appliedBy: "$appliedBy.email",
        dateApplied: "$createdAt",
      },
    }
  );

  return PriceAdjustment.aggregate(pipeline);
};

// ---------- Dispatcher ----------

// Report type → [builder, filter keys it accepts]
const REPORTS = {
  [NewReportTypeEnum.ORDERS_REPORT]: [
    getOrdersReport,
    ["paymentStatus", "platform", "status", "orderId"],
  ],
  [NewReportTypeEnum.WALK_INS_REPORT]: [getWalkInsReport, ["buyerName", "paymentMethod"]],
  [NewReportTypeEnum.FREEBIES_REPORT]: [getFreebiesReport, ["buyerName"]],
  [NewReportTypeEnum.PRODUCTS_REPORT]: [getProductsReport, ["status"]],
  [NewReportTypeEnum.PRODUCT_MOVEMENTS_REPORT]: [
    getProductMovementsReport,
    ["movementType", "platform", "orderId"],
  ],
  [NewReportTypeEnum.ITEMS_REPORT]: [getItemsReport, ["status"]],
  [NewReportTypeEnum.ITEM_MOVEMENTS_REPORT]: [getItemMovementsReport, ["movementType"]],
  [NewReportTypeEnum.PROFITS_REPORT]: [
    getOrdersWithProfitsReport,
    ["paymentStatus", "platform", "status", "orderId"],
  ],
  [NewReportTypeEnum.ADJUSTMENTS_REPORT]: [
    getPriceAdjustmentsReport,
    ["targetType", "itemName", "shopName"],
  ],
};

export const generateReport = async (req, res) => {
  try {
    // filters defaults to {} (a missing filters object used to cause a 500)
    const { reportType, startDate, endDate, filters = {} } = req.body;

    const report = REPORTS[reportType];
    if (!report) {
      return res.status(400).json({ message: "Invalid report type" });
    }

    const [build, filterKeys] = report;
    const args = { startDate, endDate };
    for (const key of filterKeys) args[key] = filters?.[key];

    const data = await build(args);
    res.json({ success: true, data });
  } catch (error) {
    console.error("Generate Report Error:", error);
    res.status(500).json({ success: false, message: "Server error generating report" });
  }
};
