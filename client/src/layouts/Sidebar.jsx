import React from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { UserRoleEnum } from "../enums/enums";
import { NAV_GROUPS } from "./navConfig";

// Brand + nav groups; shared by the desktop sidebar and the phone drawer.
export const SidebarContent = ({ onNavigate, brandAction }) => {
  const { user } = useAuth();
  const isAdmin = user?.role === UserRoleEnum.ADMIN;
  const groups = NAV_GROUPS.filter((g) => !g.adminOnly || isAdmin);

  return (
    <>
      <div className="d-flex align-items-center">
        <Link to="/dashboard" className="app-brand flex-grow-1" onClick={onNavigate}>
          <img src="/images/is-icon.png" alt="" />
          <strong>Inventory</strong>
        </Link>
        {brandAction}
      </div>
      <nav className="app-nav" aria-label="Main">
        {groups.map((group, i) => (
          <div className="app-nav-group" key={group.label ?? i}>
            {group.label && <span className="app-nav-label">{group.label}</span>}
            {group.items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                title={item.label}
                className="app-nav-link"
                onClick={onNavigate}
              >
                <item.icon aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="app-sidebar-foot">
        &copy; {new Date().getFullYear()} Kuys Jordz · v1.0
      </div>
    </>
  );
};

const Sidebar = ({ collapsed }) => (
  <aside className={`app-sidebar${collapsed ? " is-collapsed" : ""}`}>
    <SidebarContent />
  </aside>
);

export default Sidebar;
