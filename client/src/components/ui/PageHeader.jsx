import React from "react";

// Breadcrumb + page title on the left, main actions on the right.
const PageHeader = ({ title, section, actions }) => (
  <div className="page-header">
    <div className="min-w-0">
      {section && (
        <nav aria-label="Breadcrumb">
          <ol className="breadcrumb small mb-1">
            <li className="breadcrumb-item text-body-secondary">{section}</li>
            <li className="breadcrumb-item active" aria-current="page">
              {title}
            </li>
          </ol>
        </nav>
      )}
      <h1 className="m-0">{title}</h1>
    </div>
    {actions && <div className="page-header-actions">{actions}</div>}
  </div>
);

export default PageHeader;
