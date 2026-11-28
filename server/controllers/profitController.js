import Order from "../models/Order.js";
import WalkInTransaction from "../models/WalkInTransaction.js";
import { escapeRegex, normalizeString } from "../utils/commonUtils.js";
import { getCurrentMonthRange } from "../utils/dateUtils.js";
import { getEffectivePriceStage } from "../utils/priceUtils.js";
import { getPagination } from "../utils/requestUtils.js";
import {
  componentItemPrice,
  getProductIdFilters,
  getOrderPage,
  orderByIds,
} from "../utils/orderQueryUtils.js";

// Escaped, case-insensitive regex (special characters like "(" no longer
// break the query)
const toRegex = (text) => new RegExp(escapeRegex(text), "i");

// Join product and its component items. Plain lookups (no sub-pipeline) let
// MongoDB use its faster join path, which matters for month-wide stats.
const productAndItemsLookup = [
  {
    $lookup: {
      from: "products",
      localField: "product",
      foreignField: "_id",
      as: "product",
    },
  },
  { $unwind: "$product" },
  {
    $lookup: {
      from: "items",
      localField: "product.components.item",
      foreignField: "_id",
      as: "itemsInfo",
    },
  },
];

// 📌 Get orders with products, items, and profit info
export const getOrdersWithProfits = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query, 10);
    const search = (req.query.search || "").trim();
    const searchRegex = toRegex(normalizeString(search));

    // Only orders whose product exists (same rows the old $unwind kept)
    const { allIds } = await getProductIdFilters({ search: "" });
    const match = {
      product: { $in: allIds },
      ...(search && {
        $or: [
          { platformOrderId: searchRegex },
          { platform: searchRegex },
          { status: searchRegex },
        ],
      }),
    };

    // Pick the page first (indexed), then compute profit only for those orders.
    // Previously every order was joined and costed before paginating.
    const [totalOrders, pageOrders, effectivePriceStage] = await Promise.all([
      Order.countDocuments(match),
      getOrderPage(match, { skip, limit }),
      getEffectivePriceStage(),
    ]);

    let orders = [];
    if (pageOrders.length > 0) {
      const docs = await Order.aggregate([
        { $match: { _id: { $in: pageOrders.map((o) => o._id) } } },
        ...productAndItemsLookup,
        effectivePriceStage,
        {
          $addFields: {
            productCost: {
              $multiply: [
                {
                  $sum: {
                    $map: {
                      input: "$product.components",
                      as: "comp",
                      in: { $multiply: [componentItemPrice(), "$$comp.qty"] },
                    },
                  },
                },
                "$quantity",
              ],
            },
          },
        },
        {
          $addFields: {
            revenue: { $multiply: ["$effectivePrice", "$quantity"] },
            profit: {
              $subtract: [{ $multiply: ["$effectivePrice", "$quantity"] }, "$productCost"],
            },
          },
        },
        // Same response shape and key order as before (one product per order).
        // Fields are written as "$field" so the output keeps this key order.
        {
          $project: {
            _id: 1,
            platformOrderId: "$platformOrderId",
            platform: "$platform",
            orderDate: "$orderDate",
            courier: "$courier",
            status: "$status",
            quantity: "$quantity",
            isPaid: "$isPaid",
            remarks: "$remarks",
            products: [
              {
                sku: "$product.sku",
                name: "$product.name",
                variant: "$product.variant",
                quantity: "$quantity",
                cost: "$productCost",
                price: "$effectivePrice",
                revenue: "$revenue",
                profit: "$profit",
              },
            ],
            items: [
              {
                $map: {
                  input: "$product.components",
                  as: "comp",
                  in: {
                    $let: {
                      vars: {
                        itemData: {
                          $first: {
                            $filter: {
                              input: "$itemsInfo",
                              cond: { $eq: ["$$this._id", "$$comp.item"] },
                            },
                          },
                        },
                      },
                      in: {
                        sku: "$$itemData.sku",
                        name: "$$itemData.name",
                        variant: "$$itemData.variant",
                        qtyInProduct: "$$comp.qty",
                        qtyForOrder: { $multiply: ["$$comp.qty", "$quantity"] },
                        cost: "$$itemData.price",
                        totalCost: {
                          $multiply: ["$$itemData.price", "$$comp.qty", "$quantity"],
                        },
                      },
                    },
                  },
                },
              },
            ],
            // $sum of one value: null/non-numbers count as 0 (as $group did)
            totalOrderCost: { $sum: ["$productCost"] },
            totalOrderRevenue: { $sum: ["$revenue"] },
            totalOrderProfit: { $sum: ["$profit"] },
          },
        },
      ]);
      orders = orderByIds(pageOrders, docs);
    }

    res.status(200).json({
      orders,
      totalOrders,
      totalPages: Math.max(Math.ceil(totalOrders / limit), 1),
      currentPage: page,
      pageSize: limit,
    });
  } catch (error) {
    console.error("Get Orders With Profits Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// 📌 Get walk-in transactions with items and profit info
export const getWalkInTransactionsWithProfits = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query, 10);
    const search = (req.query.search || "").trim();
    const searchRegex = toRegex(normalizeString(search));

    const match = search
      ? { $or: [{ buyerName: searchRegex }, { paymentMethod: searchRegex }] }
      : {};

    // Paginate first, then join items only for the page
    const [totalTransactions, pageDocs] = await Promise.all([
      WalkInTransaction.countDocuments(match),
      WalkInTransaction.find(match)
        .select("_id")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    let transactions = [];
    if (pageDocs.length > 0) {
      const docs = await WalkInTransaction.aggregate([
        { $match: { _id: { $in: pageDocs.map((d) => d._id) } } },
        {
          $lookup: {
            from: "items",
            localField: "items.item",
            foreignField: "_id",
            pipeline: [{ $project: { sku: 1, name: 1, variant: 1, price: 1, retailPrice: 1 } }],
            as: "itemsInfo",
          },
        },
        { $unwind: "$items" },
        {
          $addFields: {
            itemData: {
              $first: {
                $filter: { input: "$itemsInfo", cond: { $eq: ["$$this._id", "$items.item"] } },
              },
            },
          },
        },
        // ✅ Use item.retailPrice for revenue and profit
        {
          $addFields: {
            itemCost: { $multiply: ["$itemData.price", "$items.quantity"] },
            itemRevenue: { $multiply: ["$itemData.retailPrice", "$items.quantity"] },
            itemProfit: {
              $subtract: [
                { $multiply: ["$itemData.retailPrice", "$items.quantity"] },
                { $multiply: ["$itemData.price", "$items.quantity"] },
              ],
            },
          },
        },
        {
          $group: {
            _id: "$_id",
            buyerName: { $first: "$buyerName" },
            paymentMethod: { $first: "$paymentMethod" },
            createdAt: { $first: "$createdAt" },
            createdBy: { $first: "$createdBy" },
            totalAmount: { $first: "$totalAmount" },
            items: {
              $push: {
                sku: "$itemData.sku",
                name: "$itemData.name",
                variant: "$itemData.variant",
                quantity: "$items.quantity",
                costPerUnit: "$itemData.price",
                retailPrice: "$itemData.retailPrice",
                itemRevenue: "$itemRevenue",
                itemCost: "$itemCost",
                itemProfit: "$itemProfit",
              },
            },
            totalTransactionCost: { $sum: "$itemCost" },
            totalTransactionRevenue: { $sum: "$itemRevenue" },
            totalTransactionProfit: { $sum: "$itemProfit" },
          },
        },
      ]);
      transactions = orderByIds(pageDocs, docs);
    }

    res.status(200).json({
      transactions,
      totalTransactions,
      totalPages: Math.max(Math.ceil(totalTransactions / limit), 1),
      currentPage: page,
      pageSize: limit,
    });
  } catch (error) {
    console.error("Get Walk-In Transactions With Profits Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// 📊 Overall profit stats for the current month
export const getProfitStats = async (req, res) => {
  try {
    const search = (req.query.search || "").trim();
    const searchRegex = toRegex(search);
    const { start: startDate, end: endDate } = getCurrentMonthRange();

    const match = {
      orderDate: { $gte: startDate, $lte: endDate },
      ...(search && {
        $or: [
          { platformOrderId: searchRegex },
          { platform: searchRegex },
          { status: searchRegex },
        ],
      }),
    };

    const effectivePriceStage = await getEffectivePriceStage();

    const [result] = await Order.aggregate([
      { $match: match },
      ...productAndItemsLookup,
      effectivePriceStage,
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
                          $multiply: [{ $ifNull: [componentItemPrice(), 0] }, "$$comp.qty"],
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
          revenue: { $multiply: ["$effectivePrice", "$quantity"] },
        },
      },
      { $addFields: { profit: { $subtract: ["$revenue", "$cost"] } } },
      {
        $group: {
          _id: null,
          overallOrders: { $sum: 1 },
          overallCost: { $sum: "$cost" },
          overallRevenue: { $sum: "$revenue" },
          overallProfit: { $sum: "$profit" },
        },
      },
    ]);

    return res.status(200).json(
      result || { overallOrders: 0, overallCost: 0, overallRevenue: 0, overallProfit: 0 }
    );
  } catch (error) {
    console.error("❌ Get Profit Stats Error:", error);
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};
