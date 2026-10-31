import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Card,
  Table,
  Select,
  DatePicker,
  Button,
  Tag,
  Tooltip,
  Spin,
  Empty,
  Dropdown,
} from "antd";
import {
  AlertOutlined,
  ReloadOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  CheckCircleOutlined,
  UserAddOutlined,
  InfoCircleOutlined,
  RightOutlined,
  DownloadOutlined,
  FilePdfOutlined,
  FileExcelOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import quarterOfYear from "dayjs/plugin/quarterOfYear";
import weekOfYear from "dayjs/plugin/weekOfYear";
import advancedFormat from "dayjs/plugin/advancedFormat";
import { dashboardService } from "../../../services/api.services";
import { useNavigate } from "react-router-dom";
import "./RecruitmentAlertSection.css";
import toastService from "../../../utils/toastService";
import { downloadCsv, downloadPdfTable } from "../../../utils/tableExport";

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);
dayjs.extend(advancedFormat);

export type ViewMode = "daily" | "weekly" | "monthly" | "quarterly" | "custom";

export const VIEW_MODE_OPTIONS = [
  { label: "Daily", value: "daily" },
  { label: "Weekly", value: "weekly" },
  { label: "Monthly", value: "monthly" },
  { label: "3 Months", value: "quarterly" },
  { label: "Custom", value: "custom" },
];

export interface FilterOption {
  id: number;
  name: string;
}

export interface DepartmentRecruitmentItem {
  departmentId?: number;
  departmentName: string;
  present: number;
  presentCount?: number;
  presentHours?: number;
  weekOff: number;
  leave: number;
  ot: number;
  otHours?: number;
  otCount?: number;
  total: number;
  required: number;
  difference: number;
  isAlert: boolean;
  status: string;
  statusLabel: string;
}

export interface RecruitmentAlertData {
  date: string;
  formattedDate: string;
  branches: FilterOption[];
  divisions: FilterOption[];
  selectedBranchId: number | null;
  selectedBranchName: string | null;
  selectedDivisionId: number | null;
  selectedDivisionName: string | null;
  hasRecruitmentAlert: boolean;
  totalShortageCount: number;
  departmentRows: DepartmentRecruitmentItem[];
  divisionTotal: DepartmentRecruitmentItem | null;
}

interface RecruitmentAlertSectionProps {
  enabled?: boolean;
  limit?: number;
}

const RecruitmentAlertSection: React.FC<RecruitmentAlertSectionProps> = ({ enabled = true, limit }) => {
  const navigate = useNavigate();
  // View Mode filter states
  const [viewMode, setViewMode] = useState<ViewMode>("daily");
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs().subtract(1, "day"));
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([
    dayjs().subtract(7, "d").subtract(1, "day"),
    dayjs().subtract(1, "day"),
  ]);
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [selectedDivisionId, setSelectedDivisionId] = useState<number | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [hasLoaded, setHasLoaded] = useState<boolean>(false);
  const [data, setData] = useState<RecruitmentAlertData | null>(null);

  // Compute startDate & endDate strings based on viewMode
  const getDateRange = useCallback(() => {
    const fmt = "YYYY-MM-DD";
    switch (viewMode) {
      case "daily":
        return {
          date: selectedDate.format(fmt),
          startDate: selectedDate.format(fmt),
          endDate: selectedDate.format(fmt),
        };
      case "weekly":
        return {
          date: selectedDate.format(fmt),
          startDate: selectedDate.startOf("week").format(fmt),
          endDate: selectedDate.endOf("week").format(fmt),
        };
      case "monthly":
        return {
          date: selectedDate.format(fmt),
          startDate: selectedDate.startOf("month").format(fmt),
          endDate: selectedDate.endOf("month").format(fmt),
        };
      case "quarterly":
        return {
          date: selectedDate.format(fmt),
          startDate: selectedDate.startOf("quarter").format(fmt),
          endDate: selectedDate.endOf("quarter").format(fmt),
        };
      case "custom":
        return {
          date: (dateRange[0] || dayjs().subtract(1, "day")).format(fmt),
          startDate: (dateRange[0] || dayjs().subtract(7, "d")).format(fmt),
          endDate: (dateRange[1] || dayjs()).format(fmt),
        };
      default:
        return {
          date: selectedDate.format(fmt),
          startDate: selectedDate.format(fmt),
          endDate: selectedDate.format(fmt),
        };
    }
  }, [viewMode, selectedDate, dateRange]);

  const renderDatePicker = () => {
    switch (viewMode) {
      case "daily":
        return (
          <DatePicker
            value={selectedDate}
            onChange={(d) => d && setSelectedDate(d)}
            allowClear={false}
            style={{ width: 140 }}
          />
        );
      case "weekly":
        return (
          <DatePicker
            picker="week"
            value={selectedDate}
            onChange={(d) => d && setSelectedDate(d)}
            allowClear={false}
            style={{ width: 160 }}
          />
        );
      case "monthly":
        return (
          <DatePicker
            picker="month"
            value={selectedDate}
            onChange={(d) => d && setSelectedDate(d)}
            allowClear={false}
            style={{ width: 140 }}
          />
        );
      case "quarterly":
        return (
          <DatePicker
            picker="quarter"
            value={selectedDate}
            onChange={(d) => d && setSelectedDate(d)}
            allowClear={false}
            style={{ width: 140 }}
          />
        );
      case "custom":
        return (
          <DatePicker.RangePicker
            value={dateRange}
            onChange={(dates) => setDateRange(dates as any)}
            style={{ width: 230 }}
          />
        );
      default:
        return null;
    }
  };

  // Fetch recruitment alert analytics
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const range = getDateRange();
      const response = await dashboardService.getRecruitmentAlertAnalytics({
        date: range.date,
        startDate: range.startDate,
        endDate: range.endDate,
        branchId: selectedBranchId,
        divisionId: selectedDivisionId,
      });

      const resData = response?.data || response;
      setData(resData);
      setHasLoaded(true);

      // Auto-sync initial division selection if not selected yet
      if (selectedDivisionId === null && resData?.selectedDivisionId) {
        setSelectedDivisionId(resData.selectedDivisionId);
      }
    } catch (err: any) {
      console.error("Failed to fetch recruitment alert analytics", err);
      toastService.error("Failed to fetch recruitment alert analytics");
    } finally {
      setLoading(false);
    }
  }, [getDateRange, selectedBranchId, selectedDivisionId]);

  useEffect(() => {
    if (enabled) {
      fetchData();
    }
  }, [enabled, fetchData]);

  // Only display departments with available values
  const allAvailableDepartmentRows = useMemo(() => {
    return (data?.departmentRows || []).filter(
      (row) =>
        row.present > 0 ||
        row.weekOff > 0 ||
        row.leave > 0 ||
        row.ot > 0 ||
        row.total > 0 ||
        row.required > 0 ||
        (row.presentCount && row.presentCount > 0)
    );
  }, [data?.departmentRows]);

  const totalDeptsCount = allAvailableDepartmentRows.length;
  const availableDepartmentRows = useMemo(() => {
    return limit ? allAvailableDepartmentRows.slice(0, limit) : allAvailableDepartmentRows;
  }, [allAvailableDepartmentRows, limit]);
  const hiddenCount = totalDeptsCount - availableDepartmentRows.length;

  const divisionTotal = data?.divisionTotal;

  // Table columns matching: dept. | present | week off | leave | total | required | difference
  const columns = [
    {
      title: "DEPT.",
      dataIndex: "departmentName",
      key: "departmentName",
      render: (text: string, record: DepartmentRecruitmentItem) => (
        <div className="dept-cell">
          <span className="dept-name-text">{text}</span>
          {record.isAlert && (
            <Tag color="error" className="dept-alert-mini-tag">
              <UserAddOutlined /> Alert
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: "PRESENT",
      dataIndex: "present",
      key: "present",
      align: "center" as const,
      render: (val: number, record: DepartmentRecruitmentItem) => (
        <Tooltip
          title={`${record.presentCount || 0} employees present`}
        >
          <span className="recruitment-val-bold present-col-val">{val > 0 ? val : "0"}</span>
        </Tooltip>
      ),
    },
    {
      title: "WEEK OFF",
      dataIndex: "weekOff",
      key: "weekOff",
      align: "center" as const,
      render: (val: number) => (
        <span className="recruitment-val-bold weekoff-col-val">{val > 0 ? val : "0"}</span>
      ),
    },
    {
      title: "LEAVE",
      dataIndex: "leave",
      key: "leave",
      align: "center" as const,
      render: (val: number) => (
        <span className="recruitment-val-bold leave-col-val">{val > 0 ? val : "0"}</span>
      ),
    },
    {
      title: "TOTAL",
      dataIndex: "total",
      key: "total",
      align: "center" as const,
      render: (val: number, record: DepartmentRecruitmentItem) => (
        <Tooltip
          title={`Total actual manpower = Present (${record.present}) + Week Off (${record.weekOff}) + Leave (${record.leave})`}
        >
          <span className="recruitment-val-bold total-col-val">{val > 0 ? val : "0"}</span>
        </Tooltip>
      ),
    },
    {
      title: "REQUIRED",
      dataIndex: "required",
      key: "required",
      align: "center" as const,
      render: (val: number) => (
        <span className="recruitment-val-bold required-col-val">{val > 0 ? val : "0"}</span>
      ),
    },
    {
      title: "DIFFERENCE",
      dataIndex: "difference",
      key: "difference",
      align: "center" as const,
      render: (val: number, record: DepartmentRecruitmentItem) => {
        if (record.isAlert) {
          return (
            <Tag color="error" className="recruitment-diff-tag shortage-diff-tag">
              <ArrowDownOutlined style={{ marginRight: 4 }} />
              {val} (Shortage)
            </Tag>
          );
        }
        if (val > 0) {
          return (
            <Tag color="success" className="recruitment-diff-tag excess-diff-tag">
              <ArrowUpOutlined style={{ marginRight: 4 }} />
              +{val} (Excess)
            </Tag>
          );
        }
        return (
          <Tag color="blue" className="recruitment-diff-tag met-diff-tag">
            <CheckCircleOutlined style={{ marginRight: 4 }} />
            0 (Met)
          </Tag>
        );
      },
    },
  ];

  /**
   * Downloads the table as PDF or CSV. It exports EVERY department with values, not just the rows
   * the dashboard card shows, so the file is complete even when the card says "View More".
   */
  const exportReport = (format: "pdf" | "csv") => {
    if (allAvailableDepartmentRows.length === 0) {
      toastService.warning("No manpower data to download");
      return;
    }
    const range = getDateRange();
    const fmt = (d: string) => dayjs(d).format("DD MMM YYYY");
    const period = viewMode === "daily" ? fmt(range.date) : `${fmt(range.startDate)} to ${fmt(range.endDate)}`;
    const title = `Man Power Recruitment Alert ${viewMode === "daily" ? `on ${period}` : `(${period})`} Working Basis`;
    const scope = `${data?.selectedBranchName || "All Branches"} / ${data?.selectedDivisionName || "All Divisions"}`;
    const diffText = (r: DepartmentRecruitmentItem) =>
      r.isAlert ? `${r.difference} (Shortage)` : r.difference > 0 ? `+${r.difference} (Excess)` : "0 (Met)";

    const head = ["Department", "Present", "Week Off", "Leave", "Total", "Required", "Difference"];
    const body = allAvailableDepartmentRows.map((r) => [
      r.departmentName, r.present, r.weekOff, r.leave, r.total, r.required, diffText(r),
    ]);
    const foot = divisionTotal
      ? ["Total", divisionTotal.present, divisionTotal.weekOff, divisionTotal.leave, divisionTotal.total,
         divisionTotal.required, diffText(divisionTotal)]
      : undefined;
    const file = `Man-Power-Recruitment-Alert_${range.startDate}${
      range.endDate !== range.startDate ? `_to_${range.endDate}` : ""}`;

    if (format === "csv") {
      downloadCsv(`${file}.csv`, [[title], [scope], [], head, ...body, ...(foot ? [foot] : [])]);
    } else {
      downloadPdfTable({
        filename: `${file}.pdf`, title, subtitle: scope, head, body, foot, centerFromColumn: 1,
      });
    }
    toastService.success(`Recruitment alert downloaded (${format.toUpperCase()})`);
  };

  return (
    <Card variant="borderless" className="recruitment-alert-card">
      {/* Alert banner when recruitment shortage is detected */}
      {data?.hasRecruitmentAlert && availableDepartmentRows.length > 0 ? (
        <div className="recruitment-banner banner-alert">
          <div className="banner-icon-col">
            <AlertOutlined className="banner-icon pulse-animation" />
          </div>
          <div className="banner-text-col">
            <h4 className="banner-title">
              RECRUITMENT ALERT: Manpower Shortage in {data.selectedDivisionName || "Division"}
            </h4>
            <p className="banner-desc">
              Based on previous day's working data, actual engaged manpower is below requirement by{" "}
              <strong>{data.totalShortageCount} workers</strong>. Additional recruitment is recommended.
            </p>
          </div>
          <div className="banner-badge-col">
            <Tag color="error" className="banner-shortage-badge">
              <UserAddOutlined /> Need {data.totalShortageCount} Workers
            </Tag>
          </div>
        </div>
      ) : availableDepartmentRows.length > 0 ? (
        <div className="recruitment-banner banner-success">
          <div className="banner-icon-col">
            <CheckCircleOutlined className="banner-icon icon-success" />
          </div>
          <div className="banner-text-col">
            <h4 className="banner-title">
              Adequate Manpower: Requirement Met for {data?.selectedDivisionName || "Division"}
            </h4>
            <p className="banner-desc">
              Actual engaged manpower meets or exceeds the required threshold based on previous day's working data. No recruitment alert required.
            </p>
          </div>
          <div className="banner-badge-col">
            <Tag color="success" className="banner-success-badge">
              <CheckCircleOutlined /> Requirement Met
            </Tag>
          </div>
        </div>
      ) : (
        <div className="recruitment-banner banner-neutral">
          <div className="banner-icon-col">
            <InfoCircleOutlined className="banner-icon" style={{ color: "#64748b" }} />
          </div>
          <div className="banner-text-col">
            <h4 className="banner-title">
              No Active Manpower Data for {data?.selectedDivisionName || "Division"}
            </h4>
            <p className="banner-desc">
              There are no department manpower records available for this date.
            </p>
          </div>
          <div className="banner-badge-col">
            <Tag className="banner-neutral-badge">No Records</Tag>
          </div>
        </div>
      )}

      {/* Header matching Image Reference */}
      <div className="recruitment-header">
        <div className="recruitment-title-block">
          <h3 className="recruitment-main-title">
            Man Power Recruitment Alert {viewMode === "daily" ? `on ${selectedDate.format("DD MMM YYYY")}` : `(${viewMode === "weekly" ? "Weekly" : viewMode === "monthly" ? "Monthly" : viewMode === "quarterly" ? "3 Months" : "Custom"})`} Working Basis
          </h3>
          <p className="recruitment-subtitle">Branch & Division Wise</p>
        </div>

        {/* Filter Controls: Date, Branch, Division */}
        <div className="recruitment-controls-row">
          <Select
            value={viewMode}
            onChange={(val) => setViewMode(val)}
            options={VIEW_MODE_OPTIONS}
            style={{ width: 120 }}
          />

          {renderDatePicker()}

          {/* Branch Dropdown */}
          <Select
            placeholder="All Branches"
            allowClear
            value={selectedBranchId}
            onChange={(val) => setSelectedBranchId(val)}
            style={{ width: 140 }}
            options={[
              { label: "All Branches", value: null },
              ...(data?.branches || []).map((b) => ({ label: b.name, value: b.id })),
            ]}
          />

          {/* Division Dropdown */}
          <Select
            placeholder="Select Division"
            value={selectedDivisionId}
            onChange={(val) => setSelectedDivisionId(val)}
            style={{ width: 160 }}
            options={(data?.divisions || []).map((d) => ({
              label: d.name,
              value: d.id,
            }))}
          />

          {/* Download (CSV / PDF) */}
          <Dropdown
            menu={{
              items: [
                { key: "pdf", label: "Download PDF", icon: <FilePdfOutlined /> },
                { key: "csv", label: "Download CSV", icon: <FileExcelOutlined /> },
              ],
              onClick: ({ key }) => exportReport(key as "pdf" | "csv"),
            }}
          >
            <Button icon={<DownloadOutlined />} disabled={!hasLoaded || loading}>
              Download
            </Button>
          </Dropdown>

          {/* Refresh button */}
          <Tooltip title="Refresh Recruitment Alert Data">
            <Button type="primary" icon={<ReloadOutlined />} onClick={fetchData} loading={loading} />
          </Tooltip>
        </div>
      </div>

      <Spin spinning={loading || !hasLoaded}>
        {!hasLoaded ? (
          <div style={{ minHeight: 240, display: "flex", alignItems: "center", justifyContent: "center" }} />
        ) : (
          /* The Manpower Recruitment Alert Table */
          <div className="recruitment-table-wrapper">
          {availableDepartmentRows.length === 0 && !loading ? (
            <div className="empty-recruitment-state">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <div>
                    <p style={{ fontWeight: 600, color: "#475569", marginBottom: 4 }}>
                      No department manpower values available for this date
                    </p>
                    <p style={{ fontSize: 12, color: "#94a3b8" }}>
                      Only departments with available values are displayed.
                    </p>
                  </div>
                }
              />
            </div>
          ) : (
            <Table<DepartmentRecruitmentItem>
              columns={columns}
              dataSource={availableDepartmentRows}
              rowKey={(r) => r.departmentId || r.departmentName}
              pagination={false}
              className="recruitment-table"
              summary={() => {
                if (!divisionTotal || availableDepartmentRows.length === 0) return null;
                return (
                  <Table.Summary fixed>
                    <Table.Summary.Row className="recruitment-total-row">
                      <Table.Summary.Cell index={0}>
                        <span className="total-row-label">Total</span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={1} align="center">
                        <Tooltip
                          title={`Total working employees: ${divisionTotal.presentCount || 0} (${divisionTotal.presentHours || 0} hrs)`}
                        >
                          <span className="recruitment-val-bold present-col-val">
                            {divisionTotal.present}
                          </span>
                        </Tooltip>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={2} align="center">
                        <span className="recruitment-val-bold weekoff-col-val">
                          {divisionTotal.weekOff}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={3} align="center">
                        <span className="recruitment-val-bold leave-col-val">
                          {divisionTotal.leave}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={4} align="center">
                        <Tooltip
                          title={`Total actual = Present (${divisionTotal.present}) + OT (${divisionTotal.ot} emp-days)`}
                        >
                          <span className="recruitment-val-bold total-col-val">
                            {divisionTotal.total}
                          </span>
                        </Tooltip>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={5} align="center">
                        <span className="recruitment-val-bold required-col-val">
                          {divisionTotal.required}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={6} align="center">
                        {divisionTotal.isAlert ? (
                          <Tag color="error" className="recruitment-diff-tag shortage-diff-tag">
                            <ArrowDownOutlined style={{ marginRight: 4 }} />
                            {divisionTotal.difference} (Shortage)
                          </Tag>
                        ) : divisionTotal.difference > 0 ? (
                          <Tag color="success" className="recruitment-diff-tag excess-diff-tag">
                            <ArrowUpOutlined style={{ marginRight: 4 }} />
                            +{divisionTotal.difference} (Excess)
                          </Tag>
                        ) : (
                          <Tag color="blue" className="recruitment-diff-tag met-diff-tag">
                            <CheckCircleOutlined style={{ marginRight: 4 }} />
                            0 (Met)
                          </Tag>
                        )}
                      </Table.Summary.Cell>
                    </Table.Summary.Row>
                  </Table.Summary>
                );
              }}
            />
          )}

          {hiddenCount > 0 && (
            <div style={{ textAlign: "right", marginTop: 16 }}>
              <Button
                type="text"
                className="view-more-btn"
                icon={<RightOutlined />}
                iconPosition="end"
                onClick={() => navigate("/dashboard/recruitment-alerts")}
              >
                View More ({hiddenCount} more department{hiddenCount !== 1 ? "s" : ""})
              </Button>
            </div>
          )}
        </div>
        )}
      </Spin>
    </Card>
  );
};

export default RecruitmentAlertSection;
