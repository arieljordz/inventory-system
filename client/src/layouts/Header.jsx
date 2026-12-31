import React from "react";
import { useLocation } from "react-router-dom";
import { LuMenu, LuPanelLeft, LuMoon, LuSun } from "react-icons/lu";
import GlobalSearch from "./GlobalSearch";
import UserDropdown from "../components/UserDropdown";
import InstallButton from "../components/InstallButton";
import { useTheme } from "../context/ThemeContext";
import { pageTitle } from "./navConfig";

const Header = ({ onOpenDrawer, onToggleCollapse, collapsed }) => {
  const { pathname } = useLocation();
  const { darkMode, toggleDarkMode } = useTheme();

  return (
    <header className="app-topbar">
      {/* Drawer below desktop width, collapse toggle on desktop */}
      <button type="button" className="app-icon-btn borderless d-lg-none" aria-label="Open menu" onClick={onOpenDrawer}>
        <LuMenu aria-hidden="true" />
      </button>
      <button
        type="button"
        className="app-icon-btn borderless d-none d-lg-inline-grid"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        aria-pressed={collapsed}
        onClick={onToggleCollapse}
      >
        <LuPanelLeft aria-hidden="true" />
      </button>

      <div className="app-topbar-title d-md-none">{pageTitle(pathname)}</div>
      <GlobalSearch />

      {/* No room on phones; they use the account menu item */}
      <InstallButton className="d-none d-md-inline-flex" labelClassName="d-none d-lg-inline" />

      <button
        type="button"
        className="app-icon-btn"
        aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
        onClick={toggleDarkMode}
      >
        {darkMode ? <LuSun aria-hidden="true" /> : <LuMoon aria-hidden="true" />}
      </button>
      <UserDropdown />
    </header>
  );
};

export default Header;
