// utils/orderQueryUtils.js
// Shared helpers for paginated order listings that join product data.
import Product from "../models/Product.js";
import Order from "../models/Order.js";

// Product cost of an order line: sum(component item price × qty) × order qty.
// Expects `product` (with components) and `itemsInfo` (component items).
export const componentItemPrice = (compVar = "$$comp") => ({
  $getField: {
    field: "price",
    input: {
      $first: {
        $filter: { input: "$itemsInfo", cond: { $eq: ["$$this._id", `${compVar}.item`] } },
      },
    },
  },
});

/**
 * IDs of existing products, plus (when searching) those matching the search.
 * Listings only show orders whose product still exists (they used $unwind on
 * the product join), so filtering on these IDs keeps pages and counts in sync.
 */
export const getProductIdFilters = async ({ search, rawRegex, normalizedRegex }) => {
  const [allIds, matchingIds] = await Promise.all([
    Product.distinct("_id"),
    search
      ? Product.distinct("_id", {
          $or: [
            { normalizedName: normalizedRegex },
            { normalizedVariant: normalizedRegex },
            { sku: rawRegex },
            { description: rawRegex },
          ],
        })
      : [],
  ]);
  return { allIds, matchingIds };
};

/**
 * Page of order IDs, newest first, using the orderDate index instead of
 * joining and sorting every order.
 */
export const getOrderPage = (match, { skip, limit }) =>
  Order.find(match)
    .select("_id")
    .sort({ orderDate: -1 })
    .hint({ orderDate: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

// Return docs in the same order as the page IDs
export const orderByIds = (pageDocs, docs) => {
  const byId = new Map(docs.map((d) => [String(d._id), d]));
  return pageDocs.map((p) => byId.get(String(p._id))).filter(Boolean);
};
