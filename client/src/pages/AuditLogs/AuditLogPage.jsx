import React, { useEffect, useState, useCallback } from "react";
import { getAllAuditLogs } from "../../services/auditlogsService";
import PageHeader from "../../components/ui/PageHeader";
import DataTable, { TableToolbar, TablePagination, useTableDensity } from "../../components/ui/DataTable";
import CopyToClipboardButton from "../../components/CopyToClipboardButton";
import { formatDateTime } from "../../utils/commonUtils";
import { useDebounce } from "../../hooks/useDebounce";

// Colour by the verb, e.g. RESTOCK_PRODUCT -> restock
const ACTION_TONES = {
  create: "success",
  import: "success",
  reimport: "success",
  restock: "primary",
  update: "info",
  support: "info",
  delete: "danger",
  restore: "warning",
  data: "warning",
};
const actionTone = (a = "") => ACTION_TONES[a.toLowerCase().split(/[_\s]/)[0]] || "secondary";
// RESTOCK_PRODUCT -> "Restock product"
const actionLabel = (a = "") => {
  const t = a.replace(/_/g, " ").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

const COLUMNS = [
  {
    key: "createdAt",
    header: "When",
    render: (l) => <span className="small">{formatDateTime(l.createdAt)}</span>,
  },
  {
    key: "action",
    header: "Action",
    render: (l) => (
      <span className={`badge rounded-pill status-badge bg-${actionTone(l.action)}-subtle text-${actionTone(l.action)}-emphasis`}>
        {actionLabel(l.action) || "—"}
      </span>
    ),
  },
  { key: "user", header: "User", render: (l) => l.user?.name || <span className="text-body-secondary">System</span> },
  {
    key: "record",
    header: "Record",
    render: (l) => (
      <div>
        <div>{l.collectionName || "—"}</div>
        {l.documentId && (
          <span className="d-inline-flex align-items-center gap-1">
            <span className="font-monospace small text-body-secondary">{l.documentId}</span>
            <CopyToClipboardButton text={l.documentId} tooltip="Copy record ID" />
          </span>
        )}
      </div>
    ),
  },
  {
    key: "description",
    header: "Description",
    wrap: true,
    render: (l) => <span className="small">{l.description || "—"}</span>,
  },
];

const AuditLogPage = () => {
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTermState] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [totalItems, setTotalItems] = useState(0);
  const [density, setDensity] = useTableDensity();
  const debouncedSearchTerm = useDebounce(searchTerm, 400);

  const setSearchTerm = (v) => {
    setSearchTermState(v);
    setCurrentPage(1);
  };

  const fetchAuditLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAllAuditLogs({ page: currentPage, limit: itemsPerPage, search: debouncedSearchTerm });
      const { logs, totalLogs, totalPages } = res.data;
      setAuditLogs(logs || []);
      setTotalItems(totalLogs || 0);
      if (currentPage > totalPages && totalPages > 0) setCurrentPage(totalPages);
    } catch (error) {
      console.error("Failed to fetch audit logs:", error);
      setAuditLogs([]);
      setTotalItems(0);
    } finally {
      setLoading(false);
    }
  }, [currentPage, itemsPerPage, debouncedSearchTerm]);

  useEffect(() => {
    fetchAuditLogs();
  }, [fetchAuditLogs]);

  return (
    <>
      <PageHeader title="Audit logs" section="Insights" />

      <div className="card dt-card-wrap">
        <TableToolbar
          search={searchTerm}
          onSearch={setSearchTerm}
          placeholder="Search actions, users or descriptions"
          density={density}
          onDensity={setDensity}
        />
        <DataTable
          mobile="scroll"
          caption="Audit logs"
          columns={COLUMNS}
          rows={auditLogs}
          loading={loading}
          density={density}
          emptyTitle="No audit logs found"
          emptyHint={searchTerm ? "Try a different search." : undefined}
        />
        <TablePagination
          page={currentPage}
          pageSize={itemsPerPage}
          total={totalItems}
          onPage={setCurrentPage}
          onPageSize={(n) => {
            setItemsPerPage(n);
            setCurrentPage(1);
          }}
          disabled={loading}
        />
      </div>
    </>
  );
};

export default AuditLogPage;
