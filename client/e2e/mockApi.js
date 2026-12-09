// Fakes the backend for smoke tests. Every /api request gets a generic
// "empty list" payload unless a route below gives something more specific.

export const ADMIN = {
  _id: "000000000000000000000001",
  name: "Test Admin",
  email: "admin@example.test",
  picture: "",
  role: "admin",
  isVerified: true,
};

const EMPTY_PAGE = {
  data: [],
  items: [],
  products: [],
  orders: [],
  transactions: [],
  users: [],
  logs: [],
  currentPage: 1,
  totalPages: 1,
  total: 0,
  totalItems: 0,
  totalProducts: 0,
  totalOrders: 0,
  totalTransactions: 0,
  pagination: { page: 1, totalPages: 1, total: 0 },
  revenueByPlatform: [],
  revenueByMonth: [],
  profitByPlatform: [],
  ordersByMonth: [],
};

const day = "2026-12-02T08:00:00.000Z";
const mk = (i, name, variant, quantity, price, extra = {}) => ({
  _id: String(i).padStart(24, "0"),
  name,
  variant,
  quantity,
  price,
  sku: "SKU-" + (1000 + i),
  shopName: i % 2 ? "S-LHANZSHOP" : "T-SHOP",
  unit: "pcs",
  status: quantity === 0 ? "Out of Stock" : "Available",
  createdAt: day,
  components: [],
  ...extra,
});
const PRODUCTS = [
  mk(1, "Ceramic Mug 12oz", "White", 142, 249),
  mk(2, "Ceramic Mug 12oz", "Black", 9, 249),
  mk(3, "Canvas Tote Bag with a very long product name that needs to wrap onto two lines", "Natural", 64, 399),
  mk(4, "Desk Planner 2027", "A5", 0, 520),
  mk(5, "Gift Set Mug + Tote", "", 18, 599),
];
const ITEMS = PRODUCTS.map((p) => ({ ...p, sku: p.sku.replace("SKU", "ITM"), retailPrice: p.price + 50, supplier: "Local" }));

// [method, url substring, body] — first match wins
const ORDERS = PRODUCTS.slice(0, 4).map((p, i) => ({
  _id: "o" + i,
  platform: ["shopee", "tiktok", "lazada", "shopee"][i],
  platformOrderId: "2612" + (480000 + i * 7919),
  orderNumber: i === 2 ? "" : "SPX" + (990000 + i * 31),
  productName: p.name,
  productVariant: p.variant,
  product: { name: p.name, variant: p.variant },
  quantity: i + 1,
  price: p.price,
  orderDate: day,
  status: ["Completed", "On Process", "Returned", "Completed"][i],
  isPaid: i !== 1,
}));
const HISTORY = [
  { _id: "h1", adjustmentType: "markup", valueType: "percentage", value: 10, oldPrice: 226.36, newPrice: 249, notes: "Supplier price up", createdAt: day },
  { _id: "h2", adjustmentType: "discount", valueType: "fixed", value: 20, oldPrice: 246.36, newPrice: 226.36, createdAt: day },
];

const PROFIT_ORDERS = ORDERS.map((o, i) => ({
  ...o,
  totalOrderCost: 150 * (i + 1),
  totalOrderRevenue: o.price * o.quantity,
  totalOrderProfit: i === 2 ? -45 : o.price * o.quantity - 150 * (i + 1),
  products: [{ name: o.productName, variant: o.productVariant, quantity: o.quantity, cost: 150, price: o.price, profit: o.price - 150 }],
  items: [[{ name: "Mug blank", variant: "White", qtyInProduct: 1, cost: 120 }]],
}));
const AUDIT = [
  { _id: "a1", action: "RESTOCK_PRODUCT", user: { name: "Test Admin" }, collectionName: "products", documentId: "000000000000000000000001", description: "Added 12 pcs to Ceramic Mug 12oz (White) — supplier delivery for the December restock, checked against the invoice.", createdAt: day },
  { _id: "a2", action: "DELETE_ITEM", user: { name: "Test Admin" }, collectionName: "items", documentId: "000000000000000000000004", description: "Deleted Desk Planner 2027 (A5)", createdAt: day },
  { _id: "a3", action: "IMPORT_ORDER", collectionName: "orders", description: "Imported 48 Shopee orders", createdAt: day },
];

const MONTHS = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const plat = (f, base) => MONTHS.map((month, i) => ({
  month,
  platforms: ["Shopee", "Tiktok", "Lazada"].map((platform, j) => ({ platform, [f]: Math.round(base * (1 + i * 0.12) * (1 - j * 0.3)) })),
}));
const CHARTS = {
  revenueByMonth: MONTHS.map((month, i) => ({ month, revenue: 42000 + i * 6100 + (i % 2) * 3000 })),
  ordersByMonth: plat("orders", 120),
  revenueByPlatform: plat("revenue", 24000),
  profitByPlatform: plat("profit", 6000),
};

const ROUTES = [
  ["GET", "/api/cost-profits/stats", () => ({ overallOrders: 1840, overallCost: 412300, overallRevenue: 688950, overallProfit: 276650 })],
  ["GET", "/api/cost-profits/profits", () => ({ orders: PROFIT_ORDERS, totalOrders: 4, totalPages: 1 })],
  ["GET", "/api/auditlogs", () => ({ logs: AUDIT, totalLogs: 3, totalPages: 1 })],
  ["POST", "/api/reports/generate", () => ({ success: true, data: ORDERS.map((o) => ({ ...o, totalPrice: o.price * o.quantity })) })],
  ["GET", "/api/orders/stats", () => ({ overall: 1840, shopee: 1012, tiktok: 538, lazada: 290 })],
  ["GET", "/api/orders", () => ({ orders: ORDERS, totalOrders: 4, totalPages: 1 })],
  ["GET", "/api/sales/stats", () => ({ totalSales: 186420, totalOrders: 512, paidOrders: 470, unpaidOrders: 42 })],
  ["GET", "/api/sales/order-sales", () => ({ orders: ORDERS, totalOrders: 4, totalPages: 1 })],
  ["GET", "/api/price-adjustments/", () => ({ data: HISTORY })],
  ["POST", "/api/price-adjustments/apply", () => ({ message: "Adjustment applied" })],
  ["POST", "/api/orders/import-orders", () => ({ details: { imported: [], skipped: [] } })],
  ["GET", "/api/walk-ins/stats", () => ({ totalSales: 48250, transactionCount: 132, avgTransactionValue: 365.53, topSellingItem: { name: "Ceramic Mug 12oz", quantity: 58 } })],
  ["GET", "/api/freebies/stats", () => ({ transactionCount: 14, totalReferenceValue: 6120, avgTransactionValue: 437.14, topSellingItem: { name: "Sticker Pack", quantity: 22 } })],
  ["GET", "/api/dashboard/charts", () => CHARTS],
  ["GET", "/api/products/stats", () => ({ availableProductCount: 248, totalAvailableQuantity: 12430, totalInToday: 86, totalOutToday: 64 })],
  ["GET", "/api/products", () => ({ products: PRODUCTS, totalProducts: 48, totalPages: 5, currentPage: 1 })],
  ["GET", "/api/items/stats", () => ({ availableItemCount: 120, totalAvailableQuantity: 5400, totalInToday: 12, totalOutToday: 30 })],
  ["GET", "/api/items", () => ({ items: ITEMS, totalItems: 25, totalPages: 3, currentPage: 1 })],
  ["GET", "/api/auth/me", () => ADMIN],
  ["POST", "/api/auth/logout", () => ({ message: "Logged out" })],
  ["GET", "/api/dashboard/stats", () => ({ productsNeedsRestock: 3, productsOutOfStock: 1, itemsNeedsRestock: 5, itemsOutOfStock: 0 })],
  ["GET", "/api/settings/feature-flags", () => []],
  ["GET", "/api/settings/commission", () => ({ value: 0 })],
  ["GET", "/api/settings/collections", () => []],
  ["GET", "/api/settings/backups", () => []],
];

export async function mockApi(page, { user = ADMIN } = {}) {
  // Only backend calls (path starts with /api/), not Vite's /src/api/*.js modules
  await page.route((url) => url.pathname.startsWith("/api/"), async (route) => {
    const req = route.request();
    const url = req.url();
    if (url.includes("/api/auth/me")) {
      return user
        ? route.fulfill({ json: user })
        : route.fulfill({ status: 401, json: { message: "No token" } });
    }
    const hit = ROUTES.find(([m, part]) => m === req.method() && url.includes(part));
    return route.fulfill({ json: hit ? hit[2]() : EMPTY_PAGE });
  });
}
