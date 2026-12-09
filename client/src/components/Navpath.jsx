import React from "react";

// Page title with a breadcrumb above it ("Inventory / Products").
const Navpath = ({ levelOne, levelTwo, levelThree }) => (
  <div className="mb-3">
    <nav aria-label="Breadcrumb">
      <ol className="breadcrumb small mb-1">
        {levelTwo && <li className="breadcrumb-item text-body-secondary">{levelTwo}</li>}
        {levelThree && (
          <li className="breadcrumb-item active" aria-current="page">
            {levelThree}
          </li>
        )}
      </ol>
    </nav>
    <h1 className="m-0">{levelOne}</h1>
  </div>
);

export default Navpath;
