import React, { useMemo } from "react";
import { formatCellValue } from "../../utils/reportUtils";

const align = (a) => (a === "right" || a === "end" ? "text-end" : a === "center" ? "text-center" : "");

// Report rows with sticky header, totals row and first column
const ReportTable = ({ reportData, columns, caption }) => {
  const totals = useMemo(() => {
    const t = {};
    columns.forEach((col) => {
      if (col.total) t[col.key] = reportData.reduce((sum, row) => sum + (Number(row[col.key]) || 0), 0);
    });
    return t;
  }, [reportData, columns]);
  const hasTotals = columns.some((c) => c.total);

  return (
    <div className="table-responsive dt-scroll report-table-container">
      <table className="table table-hover align-middle mb-0 report-table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} scope="col" className={align(col.align)}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {reportData.map((row, idx) => (
            <tr key={row._id || idx}>
              {columns.map((col) => (
                <td key={col.key} className={`${align(col.align)} ${col.total ? "tabular-nums" : ""}`}>
                  {formatCellValue(row[col.key], col.format)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {hasTotals && (
          <tfoot>
            <tr>
              {columns.map((col, idx) => (
                <td key={col.key} className={`${align(col.align)} tabular-nums`}>
                  {col.total ? formatCellValue(totals[col.key], col.format) : idx === 0 ? "Total" : ""}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
};

export default ReportTable;
