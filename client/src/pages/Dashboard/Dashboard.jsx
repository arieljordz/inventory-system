import React, { useEffect, useState } from "react";
import { LuTriangleAlert, LuCircleX, LuPackage, LuLayers } from "react-icons/lu";
import { useSpinner } from "../../context/SpinnerContext";
import { useAuth } from "../../context/AuthContext";
import { getInventoryStats } from "../../services/dashboardService";
import PageHeader from "../../components/ui/PageHeader";
import StatGrid from "../../components/ui/StatGrid";
import DashboardCharts from "./DashboardCharts";

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const { hideSpinner } = useSpinner();
  const { user } = useAuth();

  useEffect(() => {
    hideSpinner();
  }, [hideSpinner]);

  useEffect(() => {
    getInventoryStats()
      .then(({ data }) => setStats(data))
      .catch((error) => {
        console.error("Failed to fetch dashboard stats:", error);
        setStats({});
      });
  }, []);

  const n = (v) => (v ?? 0).toLocaleString();
  const firstName = user?.name?.split(" ")[0];

  return (
    <>
      <PageHeader title={firstName ? `Welcome back, ${firstName}` : "Dashboard"} />

      <h2 className="form-section-title">Needs attention</h2>
      <StatGrid
        loading={!stats}
        stats={[
          {
            label: "Products low on stock",
            value: n(stats?.productsNeedsRestock),
            icon: LuTriangleAlert,
            tone: "warning",
            to: "/products",
            hint: (
              <>
                <LuPackage aria-hidden="true" /> View products
              </>
            ),
          },
          {
            label: "Products out of stock",
            value: n(stats?.productsOutOfStock),
            icon: LuCircleX,
            tone: "danger",
            to: "/products",
            hint: (
              <>
                <LuPackage aria-hidden="true" /> View products
              </>
            ),
          },
          {
            label: "Items low on stock",
            value: n(stats?.itemsNeedsRestock),
            icon: LuTriangleAlert,
            tone: "warning",
            to: "/items",
            hint: (
              <>
                <LuLayers aria-hidden="true" /> View items
              </>
            ),
          },
          {
            label: "Items out of stock",
            value: n(stats?.itemsOutOfStock),
            icon: LuCircleX,
            tone: "danger",
            to: "/items",
            hint: (
              <>
                <LuLayers aria-hidden="true" /> View items
              </>
            ),
          },
        ]}
      />

      <h2 className="form-section-title mt-4">Sales</h2>
      <DashboardCharts />
    </>
  );
};

export default Dashboard;
