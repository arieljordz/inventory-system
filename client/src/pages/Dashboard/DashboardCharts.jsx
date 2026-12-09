import React, { useMemo } from "react";
import { useChartsData } from "../../hooks/useChartsData";
import { useTheme } from "../../context/ThemeContext";
import ChartCard from "./ChartCard";

const PLATFORM_ORDER = ["Shopee", "Tiktok", "Lazada"];
// Neutral palette (indigo / teal / amber) rather than the platforms' brand colours
const PALETTE = {
  light: ["#5b4fd1", "#0d9488", "#d97706"],
  dark: ["#8b82f0", "#2dd4bf", "#fbbf24"],
};

const peso = (v) => `₱${Number(v).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
const normalize = (s) => (s ? s.trim().toLowerCase() : "");

// One bar series per platform, values pulled from each month's `platforms` list
const byPlatform = (rows, field, colors) =>
  PLATFORM_ORDER.map((platform, i) => ({
    label: platform,
    data: rows.map((m) => m.platforms?.find((p) => normalize(p.platform) === normalize(platform))?.[field] ?? 0),
    backgroundColor: colors[i],
    borderRadius: 4,
    maxBarThickness: 28,
  }));

function DashboardCharts() {
  const { loading, revenueByMonth, ordersByMonth, revenueByPlatform, profitByPlatform } = useChartsData();
  const { darkMode } = useTheme();
  const colors = PALETTE[darkMode ? "dark" : "light"];

  const charts = useMemo(
    () => [
      {
        key: "revenue",
        title: "Revenue trend",
        type: "line",
        valueFormat: peso,
        labels: revenueByMonth.map((d) => d.month),
        datasets: [
          {
            label: "Revenue",
            data: revenueByMonth.map((d) => d.revenue),
            borderColor: colors[0],
            backgroundColor: `${colors[0]}22`,
            pointBackgroundColor: colors[0],
            borderWidth: 2,
            fill: true,
            tension: 0.3,
          },
        ],
      },
      {
        key: "orders",
        title: "Orders by platform",
        type: "bar",
        labels: ordersByMonth.map((d) => d.month),
        datasets: byPlatform(ordersByMonth, "orders", colors),
      },
      {
        key: "revenueByPlatform",
        title: "Revenue by platform",
        type: "bar",
        valueFormat: peso,
        labels: revenueByPlatform.map((d) => d.month),
        datasets: byPlatform(revenueByPlatform, "revenue", colors),
      },
      {
        key: "profit",
        title: "Profit by platform",
        type: "bar",
        valueFormat: peso,
        labels: profitByPlatform.map((d) => d.month),
        datasets: byPlatform(profitByPlatform, "profit", colors),
      },
    ],
    [revenueByMonth, ordersByMonth, revenueByPlatform, profitByPlatform, colors]
  );

  return (
    <div className="row g-3">
      {charts.map(({ key, ...chart }) => (
        <div className="col-12 col-xl-6" key={key}>
          <ChartCard {...chart} loading={loading} />
        </div>
      ))}
    </div>
  );
}

export default DashboardCharts;
