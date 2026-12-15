import React from "react";
import { Dropdown } from "react-bootstrap";
import { LuEllipsisVertical } from "react-icons/lu";

/** Kebab menu for row actions. items: [{ label, icon, onClick, danger }] */
const RowMenu = ({ label, items, disabled }) => (
  <Dropdown align="end">
    <Dropdown.Toggle
      as="button"
      type="button"
      className="btn btn-sm btn-outline-secondary dt-menu-btn"
      aria-label={label}
      disabled={disabled}
    >
      <LuEllipsisVertical aria-hidden="true" />
    </Dropdown.Toggle>
    {/* renderOnMount: Popper must attach before the first open, or the first
        open shows the menu at Bootstrap's fallback spot (top-right of the screen). */}
    <Dropdown.Menu popperConfig={{ strategy: "fixed" }} renderOnMount>
      {items.map(({ label: text, icon: Icon, onClick, danger }) => (
        <Dropdown.Item key={text} onClick={onClick} className={danger ? "text-danger" : ""}>
          {Icon && <Icon className="me-2" aria-hidden="true" />}
          {text}
        </Dropdown.Item>
      ))}
    </Dropdown.Menu>
  </Dropdown>
);

export default RowMenu;
