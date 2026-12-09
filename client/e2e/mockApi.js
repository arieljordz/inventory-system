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

// [method, url substring, body] — first match wins
const ROUTES = [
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
