import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Alert,
  Card,
  Table,
  Select,
  DatePicker,
  Button,
  Tag,
  Tooltip,
  Spin,
  Row,
  Col,
  Empty,
  Dropdown,
} from "antd";
import {
  TeamOutlined,
  ReloadOutlined,
  ApartmentOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  UsergroupAddOutlined,
  RiseOutlined,
  FallOutlined,
  RightOutlined,
  DownOutlined,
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
import "./ShiftManpowerSection.css";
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

export interface DepartmentFilterOption {
  id: number;
  name: string;
  divisionId: number | null;
}

export interface ShiftManpowerItem {
  shiftId?: number;
  shiftCode?: string;
  shiftName: string;
  timing?: string;
  departmentId?: number;
  departmentName?: string;
  required: number;
  present: number;
  presentCount?: number;
  presentHours?: number;
  extra?: number;
  halfDayExtra?: number;
  weekOffExtra?: number;
  /** Total extra: the three above. */
  ot: number;
  otCount?: number;
  otHours?: number;
  total: number;
  difference: number;
  status: "SHORTAGE" | "EXCESS" | "BALANCED" | string;
  statusLabel: string;
}

export interface DepartmentManpowerGroup {
  departmentId: number;
  departmentName: string;
  divisionId: number | null;
  divisionName?: string | null;
  shifts: ShiftManpowerItem[];
  total: ShiftManpowerItem | null;
}

export interface ShiftManpowerData {
  date: string;
  formattedDate: string;
  branches: FilterOption[];
  divisions: FilterOption[];
  departments: DepartmentFilterOption[];
  selectedBranchId: number | null;
  selectedBranchName: string | null;
  selectedDivisionId: number | null;
  selectedDivisionName: string | null;
  selectedDepartmentId?: number | null;
  selectedDepartmentName?: string | null;
  shifts: ShiftManpowerItem[];
  departmentGroups?: DepartmentManpowerGroup[];
  total: ShiftManpowerItem | null;
  waitingForApproval?: number;
}

export interface ShiftTableRow extends ShiftManpowerItem {
  rowKey: string;
  isDepartmentHeader?: boolean;
  divisionName?: string | null;
  deptTotal?: ShiftManpowerItem | null;
  shiftCount?: number;
  parentKey?: string;
}

interface ShiftManpowerSectionProps {
  enabled?: boolean;
  limit?: number;
}

const ShiftManpowerSection: React.FC<ShiftManpowerSectionProps> = ({ enabled = true, limit }) => {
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
  const [data, setData] = useState<ShiftManpowerData | null>(null);
  // Departments start collapsed; expanding one reveals its shift rows.
  const [expandedDepts, setExpandedDepts] = useState<Set<string>>(new Set());
  const toggleDept = useCallback((key: string) => {
    setExpandedDepts((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }, []);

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

  // Fetch shift manpower analytics for all departments
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const range = getDateRange();
      const response = await dashboardService.getShiftManpowerAnalytics({
        date: range.date,
        startDate: range.startDate,
        endDate: range.endDate,
        branchId: selectedBranchId,
        divisionId: selectedDivisionId,
      });

      const resData = response?.data || response;
      setData(resData);
      setHasLoaded(true);
    } catch (err: any) {
      console.error("Failed to fetch shift manpower analytics", err);
      toastService.error("Failed to fetch shift manpower analytics");
    } finally {
      setLoading(false);
    }
  }, [getDateRange, selectedBranchId, selectedDivisionId]);

  useEffect(() => {
    if (enabled) {
      fetchData();
    }
  }, [enabled, fetchData]);

  // Construct table rows: Grouped by department with department heading row
  // Only display shifts and departments where values are available
  // Builds the grouped table rows. `limitValue` caps the departments shown on the dashboard card;
  // the download calls it with no limit so the file always has every department.
  const buildRows = (limitValue: number | undefined) => {
    // 1. If backend returns departmentGroups:
    if (data?.departmentGroups && data.departmentGroups.length > 0) {
      const allGroups = data.departmentGroups.filter((group) => {
        const validShifts = (group.shifts || []).filter(
          (s) =>
            s.required > 0 ||
            s.present > 0 ||
            s.ot > 0 ||
            s.total > 0 ||
            (s.presentCount && s.presentCount > 0) ||
            (s.otCount && s.otCount > 0)
        );
        return validShifts.length > 0;
      });

      const totalCount = allGroups.length;
      const visibleGroups = limitValue ? allGroups.slice(0, limitValue) : allGroups;
      const hidden = totalCount - visibleGroups.length;

      const rows: ShiftTableRow[] = [];
      visibleGroups.forEach((group) => {
        const validShifts = (group.shifts || []).filter(
          (s) =>
            s.required > 0 ||
            s.present > 0 ||
            s.ot > 0 ||
            s.total > 0 ||
            (s.presentCount && s.presentCount > 0) ||
            (s.otCount && s.otCount > 0)
        );

        // Add department heading row
        rows.push({
          rowKey: `dept-header-${group.departmentId}`,
          isDepartmentHeader: true,
          shiftName: group.departmentName,
          departmentId: group.departmentId,
          departmentName: group.departmentName,
          divisionName: group.divisionName,
          deptTotal: group.total,
          shiftCount: validShifts.length,
          required: group.total?.required ?? 0,
          present: group.total?.present ?? 0,
          presentCount: group.total?.presentCount ?? 0,
          presentHours: group.total?.presentHours ?? 0,
          extra: group.total?.extra ?? 0,
          halfDayExtra: group.total?.halfDayExtra ?? 0,
          weekOffExtra: group.total?.weekOffExtra ?? 0,
          ot: group.total?.ot ?? 0,
          otCount: group.total?.otCount ?? 0,
          otHours: group.total?.otHours ?? 0,
          total: group.total?.total ?? 0,
          difference: group.total?.difference ?? 0,
          status: group.total?.status ?? "BALANCED",
          statusLabel: group.total?.statusLabel ?? "0 Met",
        });

        // Add shift rows under this department heading
        validShifts.forEach((s, idx) => {
          rows.push({
            ...s,
            rowKey: `dept-${group.departmentId}-shift-${s.shiftId || idx}`,
            parentKey: `dept-header-${group.departmentId}`,
            isDepartmentHeader: false,
            departmentId: group.departmentId,
            departmentName: group.departmentName,
          });
        });
      });
      return { tableRows: rows, hiddenCount: hidden };
    }

    // 2. Fallback: Group flat shifts by department if departmentGroups is not populated
    if (data?.shifts && data.shifts.length > 0) {
      const groupedMap = new Map<string, ShiftManpowerItem[]>();
      data.shifts.forEach((s) => {
        const hasVal =
          s.required > 0 ||
          s.present > 0 ||
          s.ot > 0 ||
          s.total > 0 ||
          (s.presentCount && s.presentCount > 0) ||
          (s.otCount && s.otCount > 0);
        if (!hasVal) return;
        const key = s.departmentName || "General Department";
        if (!groupedMap.has(key)) {
          groupedMap.set(key, []);
        }
        groupedMap.get(key)!.push(s);
      });

      const allEntries = Array.from(groupedMap.entries());
      const totalCount = allEntries.length;
      const visibleEntries = limitValue ? allEntries.slice(0, limitValue) : allEntries;
      const hidden = totalCount - visibleEntries.length;

      const rows: ShiftTableRow[] = [];
      visibleEntries.forEach(([deptName, shifts]) => {
        const deptReq = Math.round(shifts.reduce((acc, curr) => acc + curr.required, 0) * 10) / 10;
        const deptPres = Math.round(shifts.reduce((acc, curr) => acc + curr.present, 0) * 10) / 10;
        const deptPresCount = shifts.reduce((acc, curr) => acc + (curr.presentCount || 0), 0);
        const deptPresHours = Math.round(shifts.reduce((acc, curr) => acc + (curr.presentHours || 0), 0) * 10) / 10;
        const sumOf = (key: "extra" | "halfDayExtra" | "weekOffExtra") =>
          Math.round(shifts.reduce((acc, curr) => acc + (curr[key] || 0), 0) * 10) / 10;
        const deptOt = Math.round(shifts.reduce((acc, curr) => acc + curr.ot, 0) * 10) / 10;
        const deptOtCount = shifts.reduce((acc, curr) => acc + (curr.otCount || 0), 0);
        const deptOtHours = Math.round(shifts.reduce((acc, curr) => acc + (curr.otHours || 0), 0) * 10) / 10;
        const deptTot = Math.round(shifts.reduce((acc, curr) => acc + curr.total, 0) * 10) / 10;
        const deptDiff = Math.round((deptTot - deptReq) * 10) / 10;
        const deptStatus = deptDiff < -0.05 ? "SHORTAGE" : deptDiff > 0.05 ? "EXCESS" : "BALANCED";

        rows.push({
          rowKey: `dept-header-${deptName}`,
          isDepartmentHeader: true,
          shiftName: deptName,
          departmentName: deptName,
          required: deptReq,
          present: deptPres,
          presentCount: deptPresCount,
          presentHours: deptPresHours,
          extra: sumOf("extra"),
          halfDayExtra: sumOf("halfDayExtra"),
          weekOffExtra: sumOf("weekOffExtra"),
          ot: deptOt,
          otCount: deptOtCount,
          otHours: deptOtHours,
          total: deptTot,
          difference: deptDiff,
          status: deptStatus,
          statusLabel: deptDiff < -0.05 ? `${deptDiff} Shortage` : deptDiff > 0.05 ? `+${deptDiff} Excess` : "0 Met",
          shiftCount: shifts.length,
        });

        shifts.forEach((s, idx) => {
          rows.push({
            ...s,
            rowKey: `dept-${deptName}-shift-${s.shiftId || idx}`,
            parentKey: `dept-header-${deptName}`,
            isDepartmentHeader: false,
          });
        });
      });
      return { tableRows: rows, hiddenCount: hidden };
    }

    return { tableRows: [], hiddenCount: 0 };
  };
  const { tableRows, hiddenCount } = useMemo(() => buildRows(limit), [data, limit]);

  const totalSummary = data?.total;

  const visibleRows = useMemo(
    () => tableRows.filter((r) => r.isDepartmentHeader || !r.parentKey || expandedDepts.has(r.parentKey)),
    [tableRows, expandedDepts]
  );
  const allExpanded = tableRows.length > 0 &&
    tableRows.filter((r) => r.isDepartmentHeader).every((r) => expandedDepts.has(r.rowKey));
  const toggleAll = () =>
    setExpandedDepts(allExpanded
      ? new Set()
      : new Set(tableRows.filter((r) => r.isDepartmentHeader).map((r) => r.rowKey)));

  /** Downloads every department and shift (ignoring the card's row limit and the expanded state). */
  const exportReport = (format: "pdf" | "csv") => {
    const rows = buildRows(undefined).tableRows;
    if (rows.length === 0) {
      toastService.warning("No manpower data to download");
      return;
    }
    const range = getDateRange();
    const fmt = (d: string) => dayjs(d).format("DD MMM YYYY");
    const period = viewMode === "daily" ? fmt(range.date) : `${fmt(range.startDate)} to ${fmt(range.endDate)}`;
    const title = `Man Power Engaged ${viewMode === "daily" ? `on ${period}` : `(${period})`}`;
    const scope = `${data?.selectedBranchName || "All Branches"} / ${data?.selectedDivisionName || "All Divisions"}`;
    const diffText = (status: string, val: number) =>
      status === "SHORTAGE" ? `${val} Shortage` : status === "EXCESS" ? `+${val} Excess` : "0 Met";

    const head = ["Division", "Department", "Shift", "Timing", "Required", "Present",
      "Extra", "Half-day extra", "Week-off extra", "Total extra", "Grand total", "Difference"];
    const emphasisRows: number[] = [];
    const body = rows.map((r, i) => {
      if (r.isDepartmentHeader) emphasisRows.push(i);
      return [
        r.isDepartmentHeader ? (r.divisionName || "") : "",
        r.departmentName || "",
        r.isDepartmentHeader ? "Department total" : r.shiftName,
        r.isDepartmentHeader ? "" : (r.timing || ""),
        r.required, r.present, r.extra || 0, r.halfDayExtra || 0, r.weekOffExtra || 0, r.ot, r.total,
        diffText(r.status, r.difference),
      ];
    });
    const foot = totalSummary
      ? ["Total", "", "", "", totalSummary.required, totalSummary.present, totalSummary.extra || 0,
         totalSummary.halfDayExtra || 0, totalSummary.weekOffExtra || 0, totalSummary.ot,
         totalSummary.total, diffText(totalSummary.status, totalSummary.difference)]
      : undefined;
    const file = `Man-Power-Engaged_${range.startDate}${
      range.endDate !== range.startDate ? `_to_${range.endDate}` : ""}`;

    if (format === "csv") {
      downloadCsv(`${file}.csv`, [[title], [scope], [], head, ...body, ...(foot ? [foot] : [])]);
    } else {
      downloadPdfTable({
        filename: `${file}.pdf`, title, subtitle: scope, head, body, foot,
        orientation: "landscape", emphasisRows, centerFromColumn: 4,
      });
    }
    toastService.success(`Manpower report ready (${format.toUpperCase()})`);
  };

  // Table columns with row-spanning department heading support
  const columns = [
    {
      title: (
        <span className="shift-col-title">
          SHIFT
          <a className="expand-all-link" onClick={toggleAll}>{allExpanded ? "Collapse all" : "Expand all"}</a>
        </span>
      ),
      dataIndex: "shiftName",
      key: "shiftName",
      onCell: (record: ShiftTableRow) => {
        if (record.isDepartmentHeader) {
          return { className: "dept-heading-cell" };
        }
        return { className: "shift-data-cell" };
      },
      render: (text: string, record: ShiftTableRow) => {
        if (record.isDepartmentHeader) {
          return (
            <div className="dept-heading-content">
              <div className="dept-heading-left">
                <span className="dept-toggle-icon">
                  {expandedDepts.has(record.rowKey) ? <DownOutlined /> : <RightOutlined />}
                </span>
                <ApartmentOutlined className="dept-heading-icon" />
                <span className="dept-heading-name">{record.departmentName}</span>
                {record.divisionName && (
                  <Tag color="cyan" className="dept-division-tag">
                    {record.divisionName}
                  </Tag>
                )}
                <Tag className="dept-shifts-count-tag">
                  {record.shiftCount} {record.shiftCount === 1 ? "shift" : "shifts"} active
                </Tag>
              </div>
            </div>
          );
        }
        return (
          <div className="shift-cell">
            <span className="shift-name-text">{text}</span>
            {record.timing && <span className="shift-timing-pill">{record.timing}</span>}
          </div>
        );
      },
    },
    {
      title: "REQUIRED",
      dataIndex: "required",
      key: "required",
      align: "center" as const,
      onCell: (record: ShiftTableRow) => {
        if (record.isDepartmentHeader) return { className: "dept-heading-cell" };
        return {};
      },
      render: (val: number) => (
        <span className="manpower-val-bold required-val">{val > 0 ? val : "0"}</span>
      ),
    },
    {
      title: "PRESENT",
      dataIndex: "present",
      key: "present",
      align: "center" as const,
      onCell: (record: ShiftTableRow) => {
        if (record.isDepartmentHeader) return { className: "dept-heading-cell" };
        return {};
      },
      render: (val: number, record: ShiftTableRow) => (
        <Tooltip
          title={`${record.presentCount || 0} employees worked (${record.presentHours || 0} hrs)`}
        >
          <span className="manpower-val-bold present-val">{val > 0 ? val : "0"}</span>
        </Tooltip>
      ),
    },
    ...(
      [
        ["EXTRA", "extra"],
        ["HALF-DAY EXTRA", "halfDayExtra"],
        ["WEEK-OFF EXTRA", "weekOffExtra"],
        ["TOTAL EXTRA", "ot"],
        ["GRAND TOTAL", "total"],
      ] as const
    ).map(([title, key]) => ({
      title,
      dataIndex: key,
      key,
      align: "center" as const,
      onCell: (record: ShiftTableRow) => {
        if (record.isDepartmentHeader) return { className: "dept-heading-cell" };
        return {};
      },
      render: (val: number, record: ShiftTableRow) => {
        const value = (
          <span className={`manpower-val-bold ${key === "total" ? "total-val" : "ot-val"}`}>
            {val > 0 ? val : "0"}
          </span>
        );
        return key === "ot" ? (
          <Tooltip title={`${record.otCount || 0} employees with approved extra (${record.otHours || 0} hrs)`}>
            {value}
          </Tooltip>
        ) : (
          value
        );
      },
    })),
    {
      title: "DIFFERENCE",
      dataIndex: "difference",
      key: "difference",
      align: "center" as const,
      onCell: (record: ShiftTableRow) => {
        if (record.isDepartmentHeader) return { className: "dept-heading-cell" };
        return {};
      },
      render: (val: number, record: ShiftTableRow) => {
        if (record.status === "SHORTAGE") {
          return (
            <Tag color="error" className="diff-tag shortage-tag">
              <ArrowDownOutlined style={{ marginRight: 4 }} />
              {val} Shortage
            </Tag>
          );
        }
        if (record.status === "EXCESS") {
          return (
            <Tag color="success" className="diff-tag excess-tag">
              <ArrowUpOutlined style={{ marginRight: 4 }} />
              +{val} Excess
            </Tag>
          );
        }
        return (
          <Tag color="blue" className="diff-tag met-tag">
            <CheckCircleOutlined style={{ marginRight: 4 }} />
            0 Met
          </Tag>
        );
      },
    },
  ];

  return (
    <Card variant="borderless" className="shift-manpower-card">
      {/* Header */}
      <div className="manpower-header">
        <div className="manpower-title-block">
          <div className="manpower-badge-row">
            <Tag color="processing" className="header-eyebrow-tag">
              <TeamOutlined /> SHIFT MANPOWER
            </Tag>
          </div>
          <h3 className="manpower-main-title">
            Man Power Engaged {viewMode === "daily" ? `on ${selectedDate.format("DD MMM YYYY")}` : `(${viewMode === "weekly" ? "Weekly" : viewMode === "monthly" ? "Monthly" : viewMode === "quarterly" ? "3 Months" : "Custom"})`}
          </h3>
          <p className="manpower-subtitle">Branch, Division & Department Wise Tracking</p>
        </div>

        {/* Filter Controls: Date, Branch, Division (Department Filter removed as requested) */}
        <div className="manpower-controls-row">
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
            style={{ width: 150 }}
            options={[
              { label: "All Branches", value: null },
              ...(data?.branches || []).map((b) => ({ label: b.name, value: b.id })),
            ]}
          />

          {/* Division Dropdown */}
          <Select
            placeholder="All Divisions"
            allowClear
            value={selectedDivisionId}
            onChange={(val) => setSelectedDivisionId(val)}
            style={{ width: 160 }}
            options={[
              { label: "All Divisions", value: null },
              ...(data?.divisions || []).map((d) => ({
                label: d.name,
                value: d.id,
              })),
            ]}
          />

          {/* Download (CSV / PDF) */}
          <Dropdown
            menu={{
              items: [
                { key: "pdf", label: "View / Print PDF", icon: <FilePdfOutlined /> },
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
          <Tooltip title="Refresh Manpower Data">
            <Button type="primary" icon={<ReloadOutlined />} onClick={fetchData} loading={loading} />
          </Tooltip>
        </div>
      </div>

      <Spin spinning={loading || !hasLoaded}>
        {!hasLoaded ? (
          <div style={{ minHeight: 240, display: "flex", alignItems: "center", justifyContent: "center" }} />
        ) : (
          <>
            {/* Quick KPI Summary Stat Row - Aggregates across all displayed departments */}
            {totalSummary && (
              <Row gutter={[16, 16]} className="manpower-summary-metrics-row" style={{ marginBottom: 24 }}>
                <Col xs={12} sm={6} lg={4}>
                  <Card
                    variant="borderless"
                    className="attendance-style-stat-card"
                    styles={{ body: { padding: "16px 24px" } }}
                  >
                    <div className="stat-card-label">Required</div>
                    <div className="stat-card-value">
                      <TeamOutlined style={{ color: "#1890ff", fontSize: 20 }} />
                      <span>{totalSummary.required}</span>
                    </div>
                    <div className="stat-card-desc">From Master</div>
                  </Card>
                </Col>

                <Col xs={12} sm={6} lg={4}>
                  <Card
                    variant="borderless"
                    className="attendance-style-stat-card"
                    styles={{ body: { padding: "16px 24px" } }}
                  >
                    <div className="stat-card-label">Present</div>
                    <div className="stat-card-value">
                      <CheckCircleOutlined style={{ color: "#3f8600", fontSize: 20 }} />
                      <span>{totalSummary.present}</span>
                    </div>
                    <div className="stat-card-desc">
                      {totalSummary.presentCount || 0} Workers ({totalSummary.presentHours || 0}h)
                    </div>
                  </Card>
                </Col>

                <Col xs={12} sm={6} lg={4}>
                  <Card
                    variant="borderless"
                    className="attendance-style-stat-card"
                    styles={{ body: { padding: "16px 24px" } }}
                  >
                    <div className="stat-card-label">Total Extra</div>
                    <div className="stat-card-value">
                      <ClockCircleOutlined style={{ color: "#faad14", fontSize: 20 }} />
                      <span>{totalSummary.ot}</span>
                    </div>
                    <div className="stat-card-desc">
                      {totalSummary.otHours || 0}h approved ({totalSummary.otCount || 0} Workers)
                    </div>
                  </Card>
                </Col>

                <Col xs={12} sm={6} lg={4}>
                  <Card
                    variant="borderless"
                    className="attendance-style-stat-card"
                    styles={{ body: { padding: "16px 24px" } }}
                  >
                    <div className="stat-card-label">Grand Total</div>
                    <div className="stat-card-value">
                      <UsergroupAddOutlined style={{ color: "#722ed1", fontSize: 20 }} />
                      <span>{totalSummary.total}</span>
                    </div>
                    <div className="stat-card-desc">Present + Total extra</div>
                  </Card>
                </Col>

                <Col xs={24} sm={12} lg={8}>
                  <Card
                    variant="borderless"
                    className="attendance-style-stat-card"
                    styles={{ body: { padding: "16px 24px" } }}
                  >
                    <div className="stat-card-label">Net Manpower Status</div>
                    <div className="stat-card-value">
                      {totalSummary.status === "SHORTAGE" ? (
                        <FallOutlined style={{ color: "#cf1322", fontSize: 20 }} />
                      ) : totalSummary.status === "EXCESS" ? (
                        <RiseOutlined style={{ color: "#3f8600", fontSize: 20 }} />
                      ) : (
                        <CheckCircleOutlined style={{ color: "#1890ff", fontSize: 20 }} />
                      )}
                      <span
                        style={{
                          color:
                            totalSummary.status === "SHORTAGE"
                              ? "#cf1322"
                              : totalSummary.status === "EXCESS"
                              ? "#3f8600"
                              : "#262626",
                        }}
                      >
                        {totalSummary.difference > 0
                          ? `+${totalSummary.difference}`
                          : totalSummary.difference}
                      </span>
                    </div>
                    <div className="stat-card-desc">
                      {totalSummary.status === "SHORTAGE"
                        ? "Manpower Shortage"
                        : totalSummary.status === "EXCESS"
                        ? "Excess Manpower Engaged"
                        : "Exact Requirement Met"}
                    </div>
                  </Card>
                </Col>
              </Row>
            )}

        {!!data?.waitingForApproval && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16 }}
            message={`${data.waitingForApproval} ${data.waitingForApproval === 1 ? "person is" : "people are"} waiting for approval. Their extra or week-off work is not counted yet.`}
          />
        )}

        {/* The Manpower Table with Department Headings & Available Values Only */}
        <div className="manpower-table-wrapper">
          {tableRows.length === 0 && !loading ? (
            <div className="empty-manpower-state">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <div>
                    <p style={{ fontWeight: 600, color: "#475569", marginBottom: 4 }}>
                      No shift manpower values available for this date
                    </p>
                    <p style={{ fontSize: 12, color: "#94a3b8" }}>
                      Select another date or division to view manpower engagement.
                    </p>
                  </div>
                }
              />
            </div>
          ) : (
            <Table<ShiftTableRow>
              columns={columns}
              dataSource={visibleRows}
              rowKey={(r) => r.rowKey}
              pagination={false}
              className="shift-manpower-table"
              rowClassName={(record) =>
                record.isDepartmentHeader ? "dept-header-tr" : "shift-data-tr"
              }
              onRow={(record) =>
                record.isDepartmentHeader
                  ? { onClick: () => toggleDept(record.rowKey), style: { cursor: "pointer" } }
                  : {}
              }
              summary={() => {
                if (!totalSummary || tableRows.length === 0) return null;
                return (
                  <Table.Summary fixed>
                    <Table.Summary.Row className="manpower-total-row">
                      <Table.Summary.Cell index={0}>
                        <span className="total-row-label">Total</span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={1} align="center">
                        <span className="manpower-val-bold required-val">
                          {totalSummary.required}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={2} align="center">
                        <Tooltip
                          title={`${totalSummary.presentCount || 0} employees (${totalSummary.presentHours || 0} hrs)`}
                        >
                          <span className="manpower-val-bold present-val">
                            {totalSummary.present}
                          </span>
                        </Tooltip>
                      </Table.Summary.Cell>
                      {[totalSummary.extra, totalSummary.halfDayExtra, totalSummary.weekOffExtra].map((val, i) => (
                        <Table.Summary.Cell key={i} index={3 + i} align="center">
                          <span className="manpower-val-bold ot-val">{val || 0}</span>
                        </Table.Summary.Cell>
                      ))}
                      <Table.Summary.Cell index={6} align="center">
                        <Tooltip
                          title={`${totalSummary.otCount || 0} employees (${totalSummary.otHours || 0} hrs)`}
                        >
                          <span className="manpower-val-bold ot-val">{totalSummary.ot}</span>
                        </Tooltip>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={7} align="center">
                        <span className="manpower-val-bold total-val">
                          {totalSummary.total}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={8} align="center">
                        {totalSummary.status === "SHORTAGE" ? (
                          <Tag color="error" className="diff-tag shortage-tag">
                            <ArrowDownOutlined style={{ marginRight: 4 }} />
                            {totalSummary.difference} Shortage
                          </Tag>
                        ) : totalSummary.status === "EXCESS" ? (
                          <Tag color="success" className="diff-tag excess-tag">
                            <ArrowUpOutlined style={{ marginRight: 4 }} />
                            +{totalSummary.difference} Excess
                          </Tag>
                        ) : (
                          <Tag color="blue" className="diff-tag met-tag">
                            <CheckCircleOutlined style={{ marginRight: 4 }} />0 Met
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
                onClick={() => navigate("/dashboard/shift-manpower-engaged")}
              >
                View More ({hiddenCount} more department{hiddenCount !== 1 ? "s" : ""})
              </Button>
            </div>
          )}
        </div>
          </>
        )}
      </Spin>
    </Card>
  );
};

export default ShiftManpowerSection;
