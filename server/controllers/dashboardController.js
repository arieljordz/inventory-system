// controllers/dashboardController.js
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Item from "../models/Item.js";
import Settings from "../models/Settings.js";
import { getYearRange } from "../utils/dateUtils.js";
import { getEffectivePriceStage } from "../utils/priceUtils.js";

export const getInventoryStats = async (req, res) => {
  try {
    // 🔹 Run all four counts in parallel (previously two sequential batches)
    const [
      productsNeedsRestock,
      productsOutOfStock,
      itemsNeedsRestock,
      itemsOutOfStock,
    ] = await Promise.all([
      Product.countDocuments({ quantity: { $lte: 10 } }),
      Product.countDocuments({ quantity: { $lte: 0 } }),
      Item.countDocuments({ quantity: { $lte: 5 } }),
      Item.countDocuments({ quantity: { $lte: 0 } }),
    ]);

    res.json({
      productsNeedsRestock,
      productsOutOfStock,
      itemsNeedsRestock,
      itemsOutOfStock,
    });
  } catch (error) {
    console.error("Get Inventory Stats Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// 📌 Single aggregation that scans the year's orders once and produces
// per (month, platform) totals used by every dashboard chart.
const getMonthlyPlatformTotals = async (year, commissionRate, effectivePriceStage) => {
  const { start, end } = getYearRange(year);

  return Order.aggregate([
    { $match: { orderDate: { $gte: start, $lte: end } } },

    // Only carry the fields we need through the pipeline
    { $project: { product: 1, quantity: 1, price: 1, platform: 1, orderDate: 1 } },

    {
      $lookup: {
        from: "products",
        localField: "product",
        foreignField: "_id",
        pipeline: [{ $project: { price: 1, components: 1 } }],
        as: "product",
      },
    },
    // Keep orders whose product was deleted so order counts stay accurate;
    // they are excluded from revenue/profit below (same as before).
    { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },

    {
      $lookup: {
        from: "items",
        localField: "product.components.item",
        foreignField: "_id",
        pipeline: [{ $project: { price: 1 } }],
        as: "itemsInfo",
      },
    },

    effectivePriceStage,

    {
      $addFields: {
        hasProduct: { $cond: [{ $ifNull: ["$product._id", false] }, 1, 0] },
        revenue: { $multiply: ["$quantity", "$effectivePrice"] },
      },
    },
    {
      $addFields: {
        netRevenue: { $multiply: ["$revenue", { $subtract: [1, commissionRate] }] },
        cost: {
          $multiply: [
            {
              $ifNull: [
                {
                  $sum: {
                    $map: {
                      input: { $ifNull: ["$product.components", []] },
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
                                        input: "$itemsInfo",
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
    { $addFields: { profit: { $subtract: ["$netRevenue", "$cost"] } } },

    {
      $group: {
        _id: {
          month: { $month: { date: "$orderDate", timezone: "Asia/Manila" } },
          platform: "$platform",
        },
        orders: { $sum: 1 },
        productOrders: { $sum: "$hasProduct" },
        revenue: { $sum: { $cond: ["$hasProduct", "$revenue", null] } },
        netRevenue: { $sum: { $cond: ["$hasProduct", "$netRevenue", null] } },
        profit: { $sum: { $cond: ["$hasProduct", "$profit", null] } },
      },
    },
    { $sort: { "_id.month": 1, "_id.platform": 1 } },
  ]);
};

// 📌 Shape the (month, platform) rows into the four chart payloads
const buildCharts = (rows) => {
  const revenueByMonth = new Map();
  const ordersByMonth = new Map();
  const revenueByPlatform = new Map();
  const profitByPlatform = new Map();

  const push = (map, month, entry) => {
    if (!map.has(month)) map.set(month, { month, platforms: [] });
    map.get(month).platforms.push(entry);
  };

  for (const row of rows) {
    const month = MONTH_NAMES[row._id.month - 1];
    const platform = row._id.platform;

    push(ordersByMonth, month, { platform, orders: row.orders });

    if (row.productOrders > 0) {
      revenueByMonth.set(month, (revenueByMonth.get(month) ?? 0) + row.revenue);
      push(revenueByPlatform, month, { platform, revenue: row.netRevenue });
      push(profitByPlatform, month, {
        platform,
        revenue: row.netRevenue, // already net revenue
        profit: row.profit,
      });
    }
  }

  return {
    revenueByMonth: [...revenueByMonth].map(([month, revenue]) => ({ month, revenue })),
    ordersByMonth: [...ordersByMonth.values()],
    revenueByPlatform: [...revenueByPlatform.values()],
    profitByPlatform: [...profitByPlatform.values()],
  };
};

// 📌 Main Controller
export const getDashboardCharts = async (req, res) => {
  try {
    const year = new Date().getFullYear();

    // 🔍 Fetch commission rate and price-mode flag in parallel (once)
    const [setting, effectivePriceStage] = await Promise.all([
      Settings.findOne({ key: "commissionRate" }).lean(),
      getEffectivePriceStage(),
    ]);
    const commissionRate = setting ? Number(setting.value) : 0.25;

    const rows = await getMonthlyPlatformTotals(year, commissionRate, effectivePriceStage);

    return res.json({ commissionRate, ...buildCharts(rows) });
  } catch (error) {
    console.error("Error generating dashboard charts:", error);
    res.status(500).json({ message: "Server Error" });
  }
};
