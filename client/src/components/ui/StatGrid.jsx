import React from "react";
import { Link } from "react-router-dom";

/**
 * Row of key numbers. Each stat: { label, value, icon (component), tone, to, hint }.
 * tone is a Bootstrap theme colour used for the icon chip. With `to`, the card
 * is a link.
 */
const StatGrid = ({ stats, loading = false }) => (
  <div className="stat-grid">
    {stats.map(({ label, value, icon: Icon, tone = "primary", to, hint }) => {
      const body = (
        <>
          {Icon && (
            <span className={`stat-icon text-${tone} bg-${tone}-subtle`} aria-hidden="true">
              <Icon />
            </span>
          )}
          <span className="stat-text">
            <span className="stat-label">{label}</span>
            <span className="stat-value">
              {loading ? <span className="placeholder col-6 rounded" /> : value}
            </span>
            {hint && <span className="stat-hint">{hint}</span>}
          </span>
        </>
      );
      return to ? (
        <Link key={label} to={to} className="stat-card is-link">
          {body}
        </Link>
      ) : (
        <div key={label} className="stat-card">
          {body}
        </div>
      );
    })}
  </div>
);

export default StatGrid;
