import React, { useEffect, useState, useCallback } from "react";
import {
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
  Statistic,
  message,
} from "antd";
import {
  TeamOutlined,
  ReloadOutlined,
  CalendarOutlined,
  ApartmentOutlined,
  ShopOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { dashboardService } from "../../../services/api.services";
import "./ShiftManpowerSection.css";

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
  required: number;
  present: number;
  presentCount?: number;
  presentHours?: number;
  ot: number;
  otCount?: number;
  otHours?: number;
  total: number;
  difference: number;
  status: "SHORTAGE" | "EXCESS" | "BALANCED" | string;
  statusLabel: string;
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
  selectedDepartmentId: number | null;
  selectedDepartmentName: string | null;
  shifts: ShiftManpowerItem[];
  total: ShiftManpowerItem | null;
}

const ShiftManpowerSection: React.FC = () => {
  // Filters state
  const [dateMode, setDateMode] = useState<"previous_day" | "today" | "custom">("previous_day");
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs().subtract(1, "day"));
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [selectedDivisionId, setSelectedDivisionId] = useState<number | null>(null);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [data, setData] = useState<ShiftManpowerData | null>(null);

  // Compute effective date string (YYYY-MM-DD)
  const getEffectiveDate = useCallback(() => {
    if (dateMode === "today") {
      return dayjs().format("YYYY-MM-DD");
    }
    if (dateMode === "previous_day") {
      return dayjs().subtract(1, "day").format("YYYY-MM-DD");
    }
    return (selectedDate || dayjs().subtract(1, "day")).format("YYYY-MM-DD");
  }, [dateMode, selectedDate]);

  // Fetch shift manpower analytics
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const dateStr = getEffectiveDate();
      const response = await dashboardService.getShiftManpowerAnalytics({
        date: dateStr,
        branchId: selectedBranchId,
        divisionId: selectedDivisionId,
        departmentId: selectedDepartmentId,
      });

      const resData = response?.data || response;
      setData(resData);

      // Auto-sync initial selections from API response if not already chosen by user
      if (selectedDivisionId === null && resData?.selectedDivisionId) {
        setSelectedDivisionId(resData.selectedDivisionId);
      }
      if (selectedDepartmentId === null && resData?.selectedDepartmentId) {
        setSelectedDepartmentId(resData.selectedDepartmentId);
      }
    } catch (err: any) {
      console.error("Failed to fetch shift manpower analytics", err);
      message.error("Failed to fetch shift manpower analytics");
    } finally {
      setLoading(false);
    }
  }, [getEffectiveDate, selectedBranchId, selectedDivisionId, selectedDepartmentId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // When division changes, automatically adjust department to match
  const handleDivisionChange = (newDivId: number) => {
    setSelectedDivisionId(newDivId);
    // Find departments belonging to this division
    if (data?.departments) {
      const matchingDepts = data.departments.filter(
        (d) => d.divisionId === null || d.divisionId === newDivId
      );
      if (matchingDepts.length > 0) {
        setSelectedDepartmentId(matchingDepts[0].id);
      } else {
        setSelectedDepartmentId(null);
      }
    }
  };

  const handleDateModeChange = (mode: "previous_day" | "today" | "custom") => {
    setDateMode(mode);
    if (mode === "previous_day") {
      setSelectedDate(dayjs().subtract(1, "day"));
    } else if (mode === "today") {
      setSelectedDate(dayjs());
    }
  };

  // Filter department options based on currently selected division
  const availableDepartments = (data?.departments || []).filter(
    (d) => selectedDivisionId === null || d.divisionId === null || d.divisionId === selectedDivisionId
  );

  const totalSummary = data?.total;

  // Table columns matching Image 2 reference: shift | required | present | ot | total | difference
  const columns = [
    {
      title: "SHIFT",
      dataIndex: "shiftName",
      key: "shiftName",
      render: (text: string, record: ShiftManpowerItem) => (
        <div className="shift-cell">
          <span className="shift-name-text">{text}</span>
          {record.timing && <span className="shift-timing-pill">{record.timing}</span>}
        </div>
      ),
    },
    {
      title: "REQUIRED",
      dataIndex: "required",
      key: "required",
      align: "center" as const,
      render: (val: number) => (
        <span className="manpower-val-bold required-val">{val > 0 ? val : "0"}</span>
      ),
    },
    {
      title: "PRESENT",
      dataIndex: "present",
      key: "present",
      align: "center" as const,
      render: (val: number, record: ShiftManpowerItem) => (
        <Tooltip
          title={`${record.presentCount || 0} employees worked (${record.presentHours || 0} hrs)`}
        >
          <span className="manpower-val-bold present-val">{val > 0 ? val : "0"}</span>
        </Tooltip>
      ),
    },
    {
      title: "OT",
      dataIndex: "ot",
      key: "ot",
      align: "center" as const,
      render: (val: number, record: ShiftManpowerItem) => (
        <Tooltip
          title={`${record.otCount || 0} employees worked OT (${record.otHours || 0} hrs)`}
        >
          <span className="manpower-val-bold ot-val">{val > 0 ? val : "0"}</span>
        </Tooltip>
      ),
    },
    {
      title: "TOTAL",
      dataIndex: "total",
      key: "total",
      align: "center" as const,
      render: (val: number) => (
        <span className="manpower-val-bold total-val">{val > 0 ? val : "0"}</span>
      ),
    },
    {
      title: "DIFFERENCE",
      dataIndex: "difference",
      key: "difference",
      align: "center" as const,
      render: (val: number, record: ShiftManpowerItem) => {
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
      {/* Header matching Image 2 */}
      <div className="manpower-header">
        <div className="manpower-title-block">
          <div className="manpower-badge-row">
            <Tag color="processing" className="header-eyebrow-tag">
              <TeamOutlined /> SHIFT MANPOWER
            </Tag>
          </div>
          <h3 className="manpower-main-title">
            Man Power Engaged on{" "}
            {dateMode === "previous_day" ? "Previous Day" : data?.formattedDate || "Date"}
          </h3>
          <p className="manpower-subtitle">Branch, Division & Department Wise Tracking</p>
        </div>

        {/* Filter Controls: Date, Branch, Division, Department */}
        <div className="manpower-controls-row">
          {/* Quick Date Presets */}
          <div className="date-preset-group">
            <Button
              size="small"
              type={dateMode === "previous_day" ? "primary" : "default"}
              onClick={() => handleDateModeChange("previous_day")}
            >
              Previous Day
            </Button>
            <Button
              size="small"
              type={dateMode === "today" ? "primary" : "default"}
              onClick={() => handleDateModeChange("today")}
            >
              Today
            </Button>
            <Button
              size="small"
              type={dateMode === "custom" ? "primary" : "default"}
              onClick={() => handleDateModeChange("custom")}
            >
              Custom Date
            </Button>
          </div>

          {/* Custom DatePicker */}
          {dateMode === "custom" && (
            <DatePicker
              value={selectedDate}
              onChange={(d) => d && setSelectedDate(d)}
              format="YYYY-MM-DD"
              allowClear={false}
              style={{ width: 130 }}
            />
          )}

          {/* Branch Dropdown */}
          <Select
            placeholder="All Branches"
            allowClear
            value={selectedBranchId}
            onChange={(val) => setSelectedBranchId(val)}
            style={{ width: 140 }}
            suffixIcon={<ShopOutlined />}
            options={[
              { label: "All Branches", value: null },
              ...(data?.branches || []).map((b) => ({ label: b.name, value: b.id })),
            ]}
          />

          {/* Division Dropdown */}
          <Select
            placeholder="Select Division"
            value={selectedDivisionId}
            onChange={handleDivisionChange}
            style={{ width: 150 }}
            suffixIcon={<ApartmentOutlined />}
            options={(data?.divisions || []).map((d) => ({
              label: d.name,
              value: d.id,
            }))}
          />

          {/* Department Dropdown */}
          <Select
            placeholder="Select Department"
            value={selectedDepartmentId}
            onChange={(val) => setSelectedDepartmentId(val)}
            style={{ width: 180 }}
            options={availableDepartments.map((d) => ({
              label: d.name,
              value: d.id,
            }))}
          />

          {/* Refresh button */}
          <Tooltip title="Refresh Manpower Data">
            <Button icon={<ReloadOutlined />} onClick={fetchData} loading={loading} />
          </Tooltip>
        </div>
      </div>

      <Spin spinning={loading}>
        {/* Quick KPI Summary Stat Row */}
        {totalSummary && (
          <Row gutter={[16, 16]} className="manpower-summary-metrics-row">
            <Col xs={12} sm={6} lg={4}>
              <div className="metric-chip-card required-chip">
                <span className="chip-label">REQUIRED</span>
                <span className="chip-val">{totalSummary.required}</span>
                <span className="chip-sub">From Master</span>
              </div>
            </Col>
            <Col xs={12} sm={6} lg={4}>
              <div className="metric-chip-card present-chip">
                <span className="chip-label">PRESENT</span>
                <span className="chip-val">{totalSummary.present}</span>
                <span className="chip-sub">
                  {totalSummary.presentCount || 0} Workers ({totalSummary.presentHours || 0}h)
                </span>
              </div>
            </Col>
            <Col xs={12} sm={6} lg={4}>
              <div className="metric-chip-card ot-chip">
                <span className="chip-label">OVERTIME (OT)</span>
                <span className="chip-val">{totalSummary.ot}</span>
                <span className="chip-sub">
                  {totalSummary.otHours || 0}h Extra ({totalSummary.otCount || 0} Workers)
                </span>
              </div>
            </Col>
            <Col xs={12} sm={6} lg={4}>
              <div className="metric-chip-card total-chip">
                <span className="chip-label">TOTAL ENGAGED</span>
                <span className="chip-val">{totalSummary.total}</span>
                <span className="chip-sub">Present + OT</span>
              </div>
            </Col>
            <Col xs={24} sm={12} lg={8}>
              <div
                className={`metric-chip-card diff-summary-chip ${
                  totalSummary.status === "SHORTAGE"
                    ? "status-shortage"
                    : totalSummary.status === "EXCESS"
                    ? "status-excess"
                    : "status-met"
                }`}
              >
                <span className="chip-label">NET MANPOWER STATUS</span>
                <span className="chip-val">
                  {totalSummary.difference < 0 ? (
                    <ArrowDownOutlined style={{ marginRight: 6 }} />
                  ) : totalSummary.difference > 0 ? (
                    <ArrowUpOutlined style={{ marginRight: 6 }} />
                  ) : (
                    <CheckCircleOutlined style={{ marginRight: 6 }} />
                  )}
                  {totalSummary.difference > 0
                    ? `+${totalSummary.difference}`
                    : totalSummary.difference}
                </span>
                <span className="chip-sub">
                  {totalSummary.status === "SHORTAGE"
                    ? "Manpower Shortage"
                    : totalSummary.status === "EXCESS"
                    ? "Excess Manpower Engaged"
                    : "Exact Requirement Met"}
                </span>
              </div>
            </Col>
          </Row>
        )}

        {/* The Manpower Table matching Image 2 layout */}
        <div className="manpower-table-wrapper">
          <Table<ShiftManpowerItem>
            columns={columns}
            dataSource={data?.shifts || []}
            rowKey={(r) => r.shiftId || r.shiftName}
            pagination={false}
            className="shift-manpower-table"
            summary={() => {
              if (!totalSummary) return null;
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
                    <Table.Summary.Cell index={3} align="center">
                      <Tooltip
                        title={`${totalSummary.otCount || 0} employees (${totalSummary.otHours || 0} hrs)`}
                      >
                        <span className="manpower-val-bold ot-val">{totalSummary.ot}</span>
                      </Tooltip>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={4} align="center">
                      <span className="manpower-val-bold total-val">
                        {totalSummary.total}
                      </span>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={5} align="center">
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
        </div>
      </Spin>
    </Card>
  );
};

export default ShiftManpowerSection;
