import React, { useState } from "react";
import { toast } from "react-toastify";
import { LuFileSpreadsheet, LuFileText, LuChartNoAxesColumn } from "react-icons/lu";
import PageHeader from "../../components/ui/PageHeader";
import { exportToExcel, exportToPDF } from "../../utils/exportUtils";
import { formatDate } from "../../utils/commonUtils";
import { useReportData } from "../../hooks/useReportData";
import { useReportFilters } from "../../hooks/useReportFilters";
import { NewReportTypeEnum } from "../../enums/enums";
import ReportFilters from "./ReportFilters";
import ReportTable from "./ReportTable";

const ReportsPage = () => {
  // What the table on screen was generated from, so exports match it
  const [generated, setGenerated] = useState(null);

  const f = useReportFilters(NewReportTypeEnum.ORDERS_REPORT);
  const { reportData, dataCount, loading, fetchReportData } = useReportData(f.reportType);

  const handleGenerateReport = async () => {
    if (!f.startDate || !f.endDate) {
      toast.info("Choose a date range first");
      return;
    }
    const snapshot = { reportType: f.reportType, startDate: f.startDate, endDate: f.endDate, columns: f.columns };
    await fetchReportData({ ...snapshot, filters: f.filters });
    setGenerated(snapshot);
  };

  const shown = generated && generated.reportType === f.reportType && reportData.length > 0 ? generated : null;
  const exportArgs = shown && [reportData, shown.columns, shown.reportType, shown.startDate, shown.endDate];

  return (
    <>
      <PageHeader title="Reports" section="Insights" />

      <ReportFilters {...f} onGenerate={handleGenerateReport} onResetFilters={f.handleResetFilters} loading={loading} />

      <section className="card dt-card-wrap" aria-labelledby="report-result-title">
        <div className="dt-toolbar">
          <div className="me-auto min-w-0">
            <h2 id="report-result-title" className="fs-6 fw-semibold m-0">
              {shown ? shown.reportType : "Report"}
            </h2>
            {shown && (
              <div className="small text-body-secondary">
                {formatDate(shown.startDate)} – {formatDate(shown.endDate)} · {dataCount.toLocaleString()}{" "}
                {dataCount === 1 ? "record" : "records"}
              </div>
            )}
          </div>
          {shown && (
            <>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => exportToExcel(...exportArgs)}>
                <LuFileSpreadsheet className="me-1" aria-hidden="true" /> Excel
              </button>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => exportToPDF(...exportArgs)}>
                <LuFileText className="me-1" aria-hidden="true" /> PDF
              </button>
            </>
          )}
        </div>

        {loading ? (
          <div className="placeholder-glow p-3" aria-busy="true">
            {Array.from({ length: 5 }, (_, i) => (
              <span key={i} className="placeholder col-12 rounded mb-2" style={{ height: 28 }} />
            ))}
          </div>
        ) : shown ? (
          <ReportTable reportData={reportData} columns={shown.columns} caption={shown.reportType} />
        ) : (
          <div className="dt-empty">
            <LuChartNoAxesColumn aria-hidden="true" />
            <strong>{generated ? "No records in this range" : "No report yet"}</strong>
            <span>{generated ? "Try a wider date range or fewer filters." : "Choose a report and date range, then Generate report."}</span>
          </div>
        )}
      </section>
    </>
  );
};

export default ReportsPage;
