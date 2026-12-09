import React from "react";
import { Accordion } from "react-bootstrap";
import { LuPackage, LuShoppingCart, LuStore, LuUndo2, LuChartColumn, LuDatabase, LuFileDown, LuReceipt, LuPackageX, LuFileChartColumn, LuLightbulb } from "react-icons/lu";
import PageHeader from "../../components/ui/PageHeader";

const Documentation = () => {
  const sections = [
    {
      key: "0",
      title: "Product & Inventory Management",
      icon: LuPackage,
      group: "features",
      content: (
        <>
          <h4 className="doc-subhead">Product CRUD Operations</h4>
          <ul className="doc-list">
            <li>
              Create new products with detailed specifications and variations
            </li>
            <li>Update product information, pricing, and descriptions</li>
            <li>
              Browse a comprehensive product catalog with search and filtering
              options
            </li>
            <li>Delete or archive discontinued products</li>
          </ul>

          <h4 className="doc-subhead">Item Management & Stock Control</h4>
          <ul className="doc-list">
            <li>Automatic SKU generation and management</li>
            <li>Real-time stock level monitoring across all platforms</li>
            <li>Product variations management (size, color, model)</li>
            <li>Automated low-stock alerts with configurable thresholds</li>
            <li>Inventory valuation and cost tracking</li>
          </ul>
        </>
      ),
    },
    {
      key: "1",
      title: "Order Processing & Integration",
      icon: LuShoppingCart,
      group: "features",
      content: (
        <>
          <h4 className="doc-subhead">Multi-Platform Order Management</h4>
          <ul className="doc-list">
            <li>
              Import orders automatically from Shopee, TikTok Shop, and Lazada
            </li>
            <li>Real-time order status updates and tracking</li>
            <li>Bulk order import with data validation</li>
            <li>Track order statuses: Processing, Returned, Completed</li>
            <li>Automatic inventory adjustment upon order completion</li>
          </ul>
        </>
      ),
    },
    {
      key: "2",
      title: "Sales Channel Management",
      icon: LuStore,
      group: "features",
      content: (
        <>
          <h4 className="doc-subhead">Walk-in Transaction Processing</h4>
          <ul className="doc-list">
            <li>Point-of-sale interface for physical store transactions</li>
            <li>
              Support for multiple payment methods (cash, GCash, bank transfer)
            </li>
            <li>Receipt generation and printing capabilities</li>
          </ul>

          <h4 className="doc-subhead">Multi-Channel Sales Recording</h4>
          <ul className="doc-list">
            <li>Import completed orders from multiple platforms</li>
            <li>Update order statuses across all connected platforms</li>
            <li>Track sales for paid and unpaid orders</li>
          </ul>
        </>
      ),
    },
    {
      key: "3",
      title: "Returns & Refunds Management",
      icon: LuUndo2,
      group: "features",
      content: (
        <>
          <h4 className="doc-subhead">Return & Refund Workflow</h4>
          <ul className="doc-list">
            <li>Import return orders from e-commerce platforms</li>
            <li>Track and update return statuses across all platforms</li>
            <li>Automatic restocking and inventory reconciliation</li>
            <li>Refund tracking and customer communication</li>
          </ul>
        </>
      ),
    },
    {
      key: "4",
      title: "Reporting & Analytics",
      icon: LuChartColumn,
      group: "features",
      content: (
        <>
          <h4 className="doc-subhead">Comprehensive Reports</h4>
          <ul className="doc-list">
            <li>Order reports with filtering and summaries</li>
            <li>Walk-in transaction reports</li>
            <li>Product performance and stock movement reports</li>
            <li>Inventory activity and adjustment reports</li>
            <li>Export reports in Excel (.xlsx) and PDF formats</li>
          </ul>
        </>
      ),
    },
    {
      key: "5",
      title: "Data Management & Integration",
      icon: LuDatabase,
      group: "features",
      content: (
        <>
          <h4 className="doc-subhead">
            Platform Integration & Data Tools
          </h4>
          <ul className="doc-list">
            <li>Bulk product import using Excel templates</li>
            <li>Seamless synchronization of imported data and updates</li>
            <li>Error handling with retry mechanisms for failed imports</li>
            <li>Data validation and duplicate prevention</li>
            <li>Audit trail for all data modifications</li>
            <li>Backup and restore functionality</li>
          </ul>
        </>
      ),
    },
    {
      key: "6",
      title: "Exporting New Orders",
      icon: LuFileDown,
      group: "guides",
      content: (
        <>
          <h4 className="doc-subhead">Shopee – Exporting Orders</h4>
          <ol className="doc-steps">
            <li>
              Navigate to <span className="doc-ui">Orders</span>
            </li>
            <li>
              Go to <span className="doc-ui">My Orders</span>
            </li>
            <li>
              Apply the required{" "}
              <span className="doc-ui">Date Filter</span>
            </li>
            <li>
              Click on the <span className="doc-ui">Export</span> button
            </li>
          </ol>

          <h4 className="doc-subhead">Lazada – Exporting Orders</h4>
          <ol className="doc-steps">
            <li>
              Navigate to <span className="doc-ui">Orders</span>
            </li>
            <li>
              Go to <span className="doc-ui">Orders</span>
            </li>
            <li>
              Select <span className="doc-ui">Hand Over</span>
            </li>
            <li>
              Click on the <span className="doc-ui">Export</span> button
            </li>
          </ol>

          <h4 className="doc-subhead">TikTok Shop – Exporting Orders</h4>
          <ol className="doc-steps">
            <li>
              Navigate to <span className="doc-ui">Orders</span>
            </li>
            <li>
              Go to <span className="doc-ui">Manage Orders</span>
            </li>
            <li>
              Select <span className="doc-ui">Awaiting Collection</span>
            </li>
            <li>
              Select <span className="doc-ui">All Orders</span>
            </li>
            <li>
              Click on <span className="doc-ui">Excel</span>
            </li>
            <li>
              Then click <span className="doc-ui">Export</span>
            </li>
          </ol>
        </>
      ),
    },
    {
      key: "7",
      title: "Exporting Sales Reports",
      icon: LuReceipt,
      group: "guides",
      content: (
        <>
          <h4 className="doc-subhead">Shopee – Exporting Sales</h4>
          <ol className="doc-steps">
            <li>
              Navigate to <span className="doc-ui">Finance</span>
            </li>
            <li>
              Go to <span className="doc-ui">My Income</span>
            </li>
            <li>
              Select <span className="doc-ui">Released</span>
            </li>
            <li>
              Apply the required{" "}
              <span className="doc-ui">Date Filter</span>
            </li>
            <li>
              Click on the <span className="doc-ui">Export</span> button
            </li>
          </ol>

          <h4 className="doc-subhead">Lazada – Exporting Sales</h4>
          <ol className="doc-steps">
            <li>
              Navigate to <span className="doc-ui">Finance</span>
            </li>
            <li>
              Go to <span className="doc-ui">My Income</span>
            </li>
            <li>
              Select <span className="doc-ui">Released</span>
            </li>
            <li>
              Apply the required{" "}
              <span className="doc-ui">Date Filter</span>
            </li>
            <li>
              Click on the <span className="doc-ui">Export</span> button
            </li>
          </ol>

          <h4 className="doc-subhead">TikTok Shop – Exporting Sales</h4>
          <ol className="doc-steps">
            <li>
              Navigate to <span className="doc-ui">Finance</span>
            </li>
            <li>
              Go to <span className="doc-ui">Transactions</span>
            </li>
            <li>
              Select <span className="doc-ui">Settled</span>
            </li>
            <li>
              Apply the required{" "}
              <span className="doc-ui">Date Filter</span>
            </li>
            <li>
              Click on the <span className="doc-ui">Export</span> button
            </li>
          </ol>
        </>
      ),
    },
    {
      key: "8",
      title: "Exporting Return Orders",
      icon: LuPackageX,
      group: "guides",
      content: (
        <>
          <h4 className="doc-subhead">Shopee – Exporting Returns/Refunds/Cancelled Orders</h4>
          <ol className="doc-steps">
            <li>
              Navigate to <span className="doc-ui">My Orders</span>
            </li>
            <li>
              Go to{" "}
              <span className="doc-ui">Return / Refund / Cancel</span> tab
            </li>
            <li>
              Select <span className="doc-ui">All Orders</span>
            </li>
            <li>
              Apply the required{" "}
              <span className="doc-ui">Date Filter</span>
            </li>
            <li>
              Click on the <span className="doc-ui">Export</span> button to
              download the file
            </li>
          </ol>

          <h4 className="doc-subhead">Lazada – Exporting Failed/Cancelled Orders</h4>
          <ol className="doc-steps">
            <li>
              Navigate to <span className="doc-ui">My Orders</span>
            </li>
            <li>
              Go to{" "}
              <span className="doc-ui">
                Failed Delivery / Cancellation / Return / Refund
              </span>
            </li>
            <li>
              Select <span className="doc-ui">All Orders</span>
            </li>
            <li>
              Apply the required{" "}
              <span className="doc-ui">Date Filter</span>
            </li>
            <li>
              Click on the <span className="doc-ui">Export</span> button to
              download the file
            </li>
          </ol>

          <h4 className="doc-subhead">TikTok Shop – Exporting Cancelled Orders</h4>
          <ol className="doc-steps">
            <li>
              Navigate to <span className="doc-ui">My Orders</span>
            </li>
            <li>
              Go to the <span className="doc-ui">Cancelled</span> tab
            </li>
            <li>
              Select <span className="doc-ui">All Orders</span>
            </li>
            <li>
              Apply the required{" "}
              <span className="doc-ui">Date Filter</span>
            </li>
            <li>
              Click on the <span className="doc-ui">Export</span> button to
              download the file
            </li>
          </ol>
        </>
      ),
    },
    {
      key: "9",
      title: "Generating Reports",
      icon: LuFileChartColumn,
      group: "guides",
      content: (
        <>
          <h4 className="doc-subhead">Steps to Generate Reports</h4>
          <ol className="doc-steps">
            <li>
              Set the required <span className="doc-ui">Date Filter</span>
            </li>
            <li>
              For <span className="doc-ui">Paid Orders</span>, set{" "}
              <span className="doc-ui">Payment Status</span> to{" "}
              <span className="doc-ui">Paid</span> and{" "}
              <span className="doc-ui">Status</span> to{" "}
              <span className="doc-ui">Completed</span>
            </li>
            <li>
              For <span className="doc-ui">Unpaid Orders</span>, set{" "}
              <span className="doc-ui">Payment Status</span> to{" "}
              <span className="doc-ui">Unpaid</span> and{" "}
              <span className="doc-ui">Status</span> to{" "}
              <span className="doc-ui">On Process</span>
            </li>
            <li>
              For <span className="doc-ui">Returned Orders</span>, set{" "}
              <span className="doc-ui">Payment Status</span> to{" "}
              <span className="doc-ui">Unpaid</span> and{" "}
              <span className="doc-ui">Status</span> to{" "}
              <span className="doc-ui">Returned</span>
            </li>
            <li>Optionally, you may apply other filters as needed</li>
          </ol>
        </>
      ),
    },
  ];

  const renderGroup = (group) => (
    <Accordion defaultActiveKey={group === "features" ? sections[0].key : undefined} className="doc-accordion">
      {sections
        .filter((section) => section.group === group)
        .map((section) => (
          <Accordion.Item eventKey={section.key} key={section.key}>
            <Accordion.Header as="h3">
              <span className="doc-icon" aria-hidden="true">
                <section.icon />
              </span>
              {section.title}
            </Accordion.Header>
            <Accordion.Body>{section.content}</Accordion.Body>
          </Accordion.Item>
        ))}
    </Accordion>
  );

  return (
    <div className="doc-page">
      <PageHeader title="User guide" section="Help" />
      <p className="text-body-secondary mb-4">
        How to manage products, orders and sales for <strong className="text-body">Shopee, TikTok Shop and Lazada</strong> in one place.
      </p>

      <h2 className="doc-group-title">Features</h2>
      {renderGroup("features")}

      <h2 className="doc-group-title">How-to guides</h2>
      {renderGroup("guides")}

      <aside className="card card-body doc-tips mt-4">
        <h2 className="fs-6 fw-semibold mb-2">
          <LuLightbulb className="me-2 text-warning" aria-hidden="true" />
          Why it helps
        </h2>
        <ul className="doc-list mb-0">
          <li>
            <strong>One place for every platform:</strong> manage Shopee, TikTok Shop and Lazada together
          </li>
          <li>
            <strong>Stock stays current:</strong> imports update inventory and order status right away
          </li>
          <li>
            <strong>Less manual work:</strong> bulk imports and automatic stock changes
          </li>
          <li>
            <strong>Clear numbers:</strong> reports and profit breakdowns for better decisions
          </li>
        </ul>
        <p className="small text-body-secondary mt-3 mb-0">Need help with setup, platform imports or custom reports? Contact the development team.</p>
      </aside>
    </div>
  );
};

export default Documentation;
