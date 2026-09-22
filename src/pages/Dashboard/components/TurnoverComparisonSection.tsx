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
  Row,
  Col,
  Empty,
} from "antd";
import {
  UsergroupAddOutlined,
  ReloadOutlined,
  UserAddOutlined,
  UserDeleteOutlined,
  RiseOutlined,
  FallOutlined,
  RightOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { dashboardService } from "../../../services/api.services";
import { useNavigate } from "react-router-dom";
import "./TurnoverComparisonSection.css";
import toastService from "../../../utils/toastService";

export interface MonthMeta {
  monthKey: string;
  monthLabel: string;
  columnHeader: string;
}

export interface FilterOption {
  id: number;
  name: string;
}

export interface DepartmentTurnoverRow {
  departmentId?: number;
  departmentName: string;
  month3AddNew: number;
  month3Left: number;
  month2AddNew: number;
  month2Left: number;
  month1AddNew: number;
  month1Left: number;
}

export interface TurnoverComparisonData {
  baseMonth: string;
  months: MonthMeta[];
  branches: FilterOption[];
  divisions: FilterOption[];
  selectedBranchId: number | null;
  selectedBranchName: string | null;
  selectedDivisionId: number | null;
  selectedDivisionName: string | null;
  departmentRows: DepartmentTurnoverRow[];
  divisionTotal: DepartmentTurnoverRow | null;
}

interface TurnoverComparisonSectionProps {
  enabled?: boolean;
  limit?: number;
}

const TurnoverComparisonSection: React.FC<TurnoverComparisonSectionProps> = ({ enabled = true, limit }) => {
  const navigate = useNavigate();
  // Filters
  const [selectedMonth, setSelectedMonth] = useState<Dayjs>(dayjs());
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [selectedDivisionId, setSelectedDivisionId] = useState<number | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [hasLoaded, setHasLoaded] = useState<boolean>(false);
  const [data, setData] = useState<TurnoverComparisonData | null>(null);

  // Fetch turnover analytics
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const monthStr = (selectedMonth || dayjs()).format("YYYY-MM");
      const response = await dashboardService.getTurnoverComparisonAnalytics({
        month: monthStr,
        branchId: selectedBranchId,
        divisionId: selectedDivisionId,
      });

      const resData = response?.data || response;
      setData(resData);
      setHasLoaded(true);

      // Auto-select initial division if not selected yet
      if (selectedDivisionId === null && resData?.selectedDivisionId) {
        setSelectedDivisionId(resData.selectedDivisionId);
      }
    } catch (err: any) {
      console.error("Failed to fetch turnover comparison analytics", err);
      toastService.error("Failed to fetch manpower turnover comparison");
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedBranchId, selectedDivisionId]);

  useEffect(() => {
    if (enabled) {
      fetchData();
    }
  }, [enabled, fetchData]);

  // Only display departments with available values
  const allAvailableDepartmentRows = useMemo(() => {
    return (data?.departmentRows || []).filter(
      (row) =>
        row.month3AddNew > 0 ||
        row.month3Left > 0 ||
        row.month2AddNew > 0 ||
        row.month2Left > 0 ||
        row.month1AddNew > 0 ||
        row.month1Left > 0
    );
  }, [data?.departmentRows]);

  const totalDeptsCount = allAvailableDepartmentRows.length;
  const availableDepartmentRows = useMemo(() => {
    return limit ? allAvailableDepartmentRows.slice(0, limit) : allAvailableDepartmentRows;
  }, [allAvailableDepartmentRows, limit]);
  const hiddenCount = totalDeptsCount - availableDepartmentRows.length;

  const divisionTotal = data?.divisionTotal;
  const m3 = data?.months?.[0];
  const m2 = data?.months?.[1];
  const m1 = data?.months?.[2];

  // Total 3-month stats
  const total3MJoinings =
    (divisionTotal?.month3AddNew || 0) +
    (divisionTotal?.month2AddNew || 0) +
    (divisionTotal?.month1AddNew || 0);
  const total3MExits =
    (divisionTotal?.month3Left || 0) +
    (divisionTotal?.month2Left || 0) +
    (divisionTotal?.month1Left || 0);
  const netGrowth = total3MJoinings - total3MExits;

  // Grouped columns with proper Capitalized labels:
  // Dept. | Month 3 (Add New, Left) | Month 2 (Add New, Left) | Month 1 (Add New, Left)
  const columns: any = [
    {
      title: "Dept.",
      dataIndex: "departmentName",
      key: "departmentName",
      fixed: "left",
      width: 220,
      render: (text: string) => <span className="turnover-dept-title">{text}</span>,
    },
    {
      title: (
        <div className="grouped-month-header">
          <span className="month-sublabel">{m3?.monthLabel || "Month 3"}</span>
        </div>
      ),
      children: [
        {
          title: "Add New",
          dataIndex: "month3AddNew",
          key: "month3AddNew",
          align: "center",
          render: (val: number) => (
            <span className={`turnover-val ${val > 0 ? "val-join" : "val-zero"}`}>
              {val}
            </span>
          ),
        },
        {
          title: "Left",
          dataIndex: "month3Left",
          key: "month3Left",
          align: "center",
          render: (val: number) => (
            <span className={`turnover-val ${val > 0 ? "val-exit" : "val-zero"}`}>
              {val}
            </span>
          ),
        },
      ],
    },
    {
      title: (
        <div className="grouped-month-header">
          <span className="month-sublabel">{m2?.monthLabel || "Month 2"}</span>
        </div>
      ),
      children: [
        {
          title: "Add New",
          dataIndex: "month2AddNew",
          key: "month2AddNew",
          align: "center",
          render: (val: number) => (
            <span className={`turnover-val ${val > 0 ? "val-join" : "val-zero"}`}>
              {val}
            </span>
          ),
        },
        {
          title: "Left",
          dataIndex: "month2Left",
          key: "month2Left",
          align: "center",
          render: (val: number) => (
            <span className={`turnover-val ${val > 0 ? "val-exit" : "val-zero"}`}>
              {val}
            </span>
          ),
        },
      ],
    },
    {
      title: (
        <div className="grouped-month-header">
          <span className="month-sublabel">{m1?.monthLabel || "Month 1"}</span>
        </div>
      ),
      children: [
        {
          title: "Add New",
          dataIndex: "month1AddNew",
          key: "month1AddNew",
          align: "center",
          render: (val: number) => (
            <span className={`turnover-val ${val > 0 ? "val-join" : "val-zero"}`}>
              {val}
            </span>
          ),
        },
        {
          title: "Left",
          dataIndex: "month1Left",
          key: "month1Left",
          align: "center",
          render: (val: number) => (
            <span className={`turnover-val ${val > 0 ? "val-exit" : "val-zero"}`}>
              {val}
            </span>
          ),
        },
      ],
    },
  ];

  return (
    <Card variant="borderless" className="turnover-comparison-card">
      {/* Header with Title Case */}
      <div className="turnover-header">
        <div className="turnover-title-block">
          <div className="turnover-badge-row">
            <Tag color="cyan" className="header-eyebrow-tag">
              <UsergroupAddOutlined /> MANPOWER TURNOVER
            </Tag>
          </div>
          <h3 className="turnover-main-title">
            Man Power Turnover Comparison Last 3 Months
          </h3>
          <p className="turnover-subtitle">Branch & Division Wise</p>
        </div>

        {/* Filter Controls: Month Picker, Branch, Division */}
        <div className="turnover-controls-row">
          {/* Base Month */}
          <DatePicker
            picker="month"
            value={selectedMonth}
            onChange={(m) => m && setSelectedMonth(m)}
            format="YYYY-MM"
            allowClear={false}
            style={{ width: 130 }}
            placeholder="Select Month"
          />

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

          {/* Refresh Button */}
          <Tooltip title="Refresh Turnover Data">
            <Button type="primary" icon={<ReloadOutlined />} onClick={fetchData} loading={loading} />
          </Tooltip>
        </div>
      </div>

      <Spin spinning={loading || !hasLoaded}>
        {!hasLoaded ? (
          <div style={{ minHeight: 240, display: "flex", alignItems: "center", justifyContent: "center" }} />
        ) : (
          <>
            {/* Stats Cards - styled like AttendanceRegister */}
            <Row gutter={[16, 16]} className="turnover-stat-cards-row" style={{ marginBottom: 24 }}>
              <Col xs={12} sm={8}>
                <Card
                  variant="borderless"
                  className="attendance-style-stat-card"
                  styles={{ body: { padding: "16px 24px" } }}
                >
                  <div className="stat-card-label">Total New Joiners (3M)</div>
                  <div className="stat-card-value">
                    <UserAddOutlined style={{ color: "#3f8600", fontSize: 20 }} />
                    <span>{total3MJoinings}</span>
                  </div>
                  <div className="stat-card-desc">Employees added in last 3 months</div>
                </Card>
              </Col>
              <Col xs={12} sm={8}>
                <Card
                  variant="borderless"
                  className="attendance-style-stat-card"
                  styles={{ body: { padding: "16px 24px" } }}
                >
                  <div className="stat-card-label">Total Left Employees (3M)</div>
                  <div className="stat-card-value">
                    <UserDeleteOutlined style={{ color: "#cf1322", fontSize: 20 }} />
                    <span>{total3MExits}</span>
                  </div>
                  <div className="stat-card-desc">Employees exited in last 3 months</div>
                </Card>
              </Col>
              <Col xs={24} sm={8}>
                <Card
                  variant="borderless"
                  className="attendance-style-stat-card"
                  styles={{ body: { padding: "16px 24px" } }}
                >
                  <div className="stat-card-label">Net Manpower Change (3M)</div>
                  <div className="stat-card-value">
                    {netGrowth >= 0 ? (
                      <RiseOutlined style={{ color: "#1890ff", fontSize: 20 }} />
                    ) : (
                      <FallOutlined style={{ color: "#cf1322", fontSize: 20 }} />
                    )}
                    <span style={{ color: netGrowth < 0 ? "#cf1322" : "#262626" }}>
                      {netGrowth > 0 ? `+${netGrowth}` : netGrowth}
                    </span>
                  </div>
                  <div className="stat-card-desc">
                    {netGrowth >= 0 ? "Net Workforce Growth" : "Net Workforce Reduction"}
                  </div>
                </Card>
              </Col>
            </Row>

        {/* The Turnover Comparison Table */}
        <div className="turnover-table-wrapper">
          {availableDepartmentRows.length === 0 && !loading ? (
            <div className="empty-turnover-state">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <div>
                    <p style={{ fontWeight: 600, color: "#475569", marginBottom: 4 }}>
                      No department turnover values available for this period
                    </p>
                    <p style={{ fontSize: 12, color: "#94a3b8" }}>
                      Only departments with available values are displayed.
                    </p>
                  </div>
                }
              />
            </div>
          ) : (
            <Table<DepartmentTurnoverRow>
              columns={columns}
              dataSource={availableDepartmentRows}
              rowKey={(r) => r.departmentId || r.departmentName}
              pagination={false}
              className="turnover-table"
              bordered
              summary={() => {
                if (!divisionTotal || availableDepartmentRows.length === 0) return null;
                return (
                  <Table.Summary fixed>
                    <Table.Summary.Row className="turnover-total-row">
                      <Table.Summary.Cell index={0}>
                        <span className="total-cell-text">Total</span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={1} align="center">
                        <span className="turnover-val-bold val-join">
                          {divisionTotal.month3AddNew}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={2} align="center">
                        <span className="turnover-val-bold val-exit">
                          {divisionTotal.month3Left}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={3} align="center">
                        <span className="turnover-val-bold val-join">
                          {divisionTotal.month2AddNew}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={4} align="center">
                        <span className="turnover-val-bold val-exit">
                          {divisionTotal.month2Left}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={5} align="center">
                        <span className="turnover-val-bold val-join">
                          {divisionTotal.month1AddNew}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={6} align="center">
                        <span className="turnover-val-bold val-exit">
                          {divisionTotal.month1Left}
                        </span>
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
                type="link"
                icon={<RightOutlined />}
                iconPosition="end"
                onClick={() => navigate("/dashboard/turnover-comparison")}
                style={{ padding: 0, fontWeight: 600, color: "#2563eb" }}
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

export default TurnoverComparisonSection;
