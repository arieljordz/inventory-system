import React, { useState } from "react";
import { Outlet } from "react-router-dom";
import { Offcanvas } from "react-bootstrap";
import { LuX } from "react-icons/lu";
import Header from "./Header";
import Sidebar, { SidebarContent } from "./Sidebar";

const COLLAPSE_KEY = "sidebarCollapsed";

const MainLayout = () => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === "1");

  const toggleCollapse = () =>
    setCollapsed((prev) => {
      localStorage.setItem(COLLAPSE_KEY, prev ? "0" : "1");
      return !prev;
    });

  const closeDrawer = () => setDrawerOpen(false);

  return (
    <div className="app-shell">
      <Sidebar collapsed={collapsed} />

      <Offcanvas show={drawerOpen} onHide={closeDrawer} className="app-drawer" aria-label="Menu">
        <SidebarContent
          onNavigate={closeDrawer}
          brandAction={
            <button type="button" className="app-icon-btn borderless me-2" aria-label="Close menu" onClick={closeDrawer}>
              <LuX aria-hidden="true" />
            </button>
          }
        />
      </Offcanvas>

      <div className="app-main">
        <Header
          onOpenDrawer={() => setDrawerOpen(true)}
          onToggleCollapse={toggleCollapse}
          collapsed={collapsed}
        />
        <main className="app-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
