import {
  LuLayoutDashboard,
  LuPackage,
  LuLayers,
  LuTag,
  LuClipboardList,
  LuShoppingCart,
  LuGift,
  LuTrendingUp,
  LuCoins,
  LuFileText,
  LuHistory,
  LuUsers,
  LuSettings,
} from "react-icons/lu";

// Sidebar groups. `adminOnly` groups are hidden from non-admin users.
export const NAV_GROUPS = [
  {
    items: [{ path: "/dashboard", label: "Dashboard", icon: LuLayoutDashboard }],
  },
  {
    label: "Inventory",
    items: [
      { path: "/products", label: "Products", icon: LuPackage },
      { path: "/items", label: "Items", icon: LuLayers },
      { path: "/price-adjustments", label: "Price adjustments", icon: LuTag },
    ],
  },
  {
    label: "Transactions",
    items: [
      { path: "/orders", label: "Orders", icon: LuClipboardList },
      { path: "/walk-ins", label: "Walk-ins", icon: LuShoppingCart },
      { path: "/freebies", label: "Freebies", icon: LuGift },
      { path: "/sales", label: "Sales", icon: LuTrendingUp },
    ],
  },
  {
    label: "Insights",
    items: [
      { path: "/cost-profits", label: "Cost & profits", icon: LuCoins },
      { path: "/reports", label: "Reports", icon: LuFileText },
      { path: "/auditlogs", label: "Audit logs", icon: LuHistory },
    ],
  },
  {
    label: "Admin",
    adminOnly: true,
    items: [
      { path: "/users", label: "Users", icon: LuUsers },
      { path: "/settings", label: "Settings", icon: LuSettings },
    ],
  },
];

const EXTRA_TITLES = { "/documentation": "Help & docs" };

export const pageTitle = (pathname) => {
  for (const group of NAV_GROUPS) {
    const hit = group.items.find((i) => pathname.startsWith(i.path));
    if (hit) return hit.label;
  }
  return EXTRA_TITLES[pathname] ?? "";
};
