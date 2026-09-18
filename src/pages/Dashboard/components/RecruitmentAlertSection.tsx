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
  message,
} from "antd";
import {
  AlertOutlined,
  ReloadOutlined,
  ApartmentOutlined,
  ShopOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  CheckCircleOutlined,
  UserAddOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { dashboardService } from "../../../services/api.services";
import "./RecruitmentAlertSection.css";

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
}

const RecruitmentAlertSection: React.FC<RecruitmentAlertSectionProps> = ({ enabled = true }) => {
  // Filter states
  const [dateMode, setDateMode] = useState<"previous_day" | "today" | "custom">("previous_day");
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs().subtract(1, "day"));
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [selectedDivisionId, setSelectedDivisionId] = useState<number | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [hasLoaded, setHasLoaded] = useState<boolean>(false);
  const [data, setData] = useState<RecruitmentAlertData | null>(null);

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

  // Fetch recruitment alert analytics
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const dateStr = getEffectiveDate();
      const response = await dashboardService.getRecruitmentAlertAnalytics({
        date: dateStr,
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
      message.error("Failed to fetch recruitment alert analytics");
    } finally {
      setLoading(false);
    }
  }, [getEffectiveDate, selectedBranchId, selectedDivisionId]);

  useEffect(() => {
    if (enabled) {
      fetchData();
    }
  }, [enabled, fetchData]);

  const handleDateModeChange = (mode: "previous_day" | "today" | "custom") => {
    setDateMode(mode);
    if (mode === "previous_day") {
      setSelectedDate(dayjs().subtract(1, "day"));
    } else if (mode === "today") {
      setSelectedDate(dayjs());
    }
  };

  // Only display departments with available values
  const availableDepartmentRows = useMemo(() => {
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
          title={`Attendance-based: ${record.presentCount || 0} employees worked (${record.presentHours || 0} hrs)`}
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
          title={`Total actual manpower = Present (${record.present}) + OT (${record.ot} emp-days / ${record.otHours || 0} hrs)`}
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
            Man Power Recruitment Alert on Previous Day Working Basis
          </h3>
          <p className="recruitment-subtitle">Branch & Division Wise</p>
        </div>

        {/* Filter Controls: Date, Branch, Division */}
        <div className="recruitment-controls-row">
          {/* Quick Date Presets */}
          <div className="recruitment-date-presets">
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
            onChange={(val) => setSelectedDivisionId(val)}
            style={{ width: 160 }}
            suffixIcon={<ApartmentOutlined />}
            options={(data?.divisions || []).map((d) => ({
              label: d.name,
              value: d.id,
            }))}
          />

          {/* Refresh button */}
          <Tooltip title="Refresh Recruitment Alert Data">
            <Button icon={<ReloadOutlined />} onClick={fetchData} loading={loading} />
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
        </div>
        )}
      </Spin>
    </Card>
  );
};

export default RecruitmentAlertSection;
