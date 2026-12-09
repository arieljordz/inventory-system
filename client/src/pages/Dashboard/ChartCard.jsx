import React, { useEffect, useRef } from "react";
import Chart from "chart.js/auto";
import { LuChartColumn } from "react-icons/lu";
import { useTheme } from "../../context/ThemeContext";

const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/**
 * One chart in a card. Rebuilds only when the data or the theme changes
 * (callers should memoise `datasets`). Axis, grid and legend colours come
 * from the current theme's CSS variables.
 */
function ChartCard({ title, type, labels, datasets, loading, valueFormat }) {
  const canvasRef = useRef(null);
  const { darkMode } = useTheme();
  const hasData = labels?.length > 0 && datasets?.some((d) => d.data?.some((v) => v));

  useEffect(() => {
    if (!canvasRef.current || !hasData) return undefined;
    const text = cssVar("--bs-secondary-color");
    const grid = cssVar("--bs-border-color");
    const font = { family: cssVar("--bs-body-font-family") || "Inter, sans-serif", size: 12 };
    const tick = valueFormat ? { callback: (v) => valueFormat(v) } : {};

    const chart = new Chart(canvasRef.current, {
      type,
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            display: datasets.length > 1,
            position: "bottom",
            labels: { color: text, font, boxWidth: 10, boxHeight: 10, usePointStyle: true },
          },
          tooltip: valueFormat
            ? { callbacks: { label: (c) => `${c.dataset.label}: ${valueFormat(c.parsed.y)}` } }
            : {},
        },
        scales: {
          x: { ticks: { color: text, font }, grid: { display: false }, border: { color: grid } },
          y: { beginAtZero: true, ticks: { color: text, font, ...tick }, grid: { color: grid }, border: { display: false } },
        },
      },
    });
    return () => chart.destroy();
  }, [type, labels, datasets, hasData, darkMode, valueFormat]);

  return (
    <div className="card h-100">
      <div className="card-body">
        <h2 className="fs-6 fw-semibold mb-3">{title}</h2>
        <div className="chart-box">
          {loading ? (
            <div className="placeholder-glow h-100" aria-hidden="true">
              <span className="placeholder w-100 h-100 rounded" />
            </div>
          ) : hasData ? (
            <canvas ref={canvasRef} role="img" aria-label={title} />
          ) : (
            <div className="dt-empty h-100 justify-content-center">
              <LuChartColumn aria-hidden="true" />
              <strong>No data yet</strong>
              <span>This chart fills in once orders come in.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ChartCard;
