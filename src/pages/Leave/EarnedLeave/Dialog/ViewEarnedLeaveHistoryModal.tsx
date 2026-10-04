import React, { useEffect, useState } from "react";
import {
  Modal,
  Spin,
  Row,
  Col,
  Card,
  Typography,
  Tag,
  Select,
  Divider,
  Descriptions,
  Badge,
  Table,
  Tooltip,
} from "antd";
import {
  CalendarOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DollarOutlined,
  FieldTimeOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { leaveService } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";

const { Title, Text } = Typography;
const { Option } = Select;

interface ViewEarnedLeaveHistoryModalProps {
  open: boolean;
  onCancel: () => void;
  empNo: string | null;
  initialYear: number;
}

const ViewEarnedLeaveHistoryModal: React.FC<ViewEarnedLeaveHistoryModalProps> = ({
  open,
  onCancel,
  empNo,
  initialYear,
}) => {
  const [loading, setLoading] = useState(false);
  const [selectedYear, setSelectedYear] = useState<number>(initialYear);
  const [historyData, setHistoryData] = useState<any>(null);

  useEffect(() => {
    if (open && empNo) {
      setSelectedYear(initialYear);
      fetchHistory(empNo, initialYear);
    }
  }, [open, empNo, initialYear]);

  const fetchHistory = async (employeeNo: string, year: number) => {
    setLoading(true);
    try {
      const res = await leaveService.getEarnedLeaveHistory(employeeNo, year);
      if (res?.status && res.data) {
        setHistoryData(res.data);
      } else {
        setHistoryData(null);
      }
    } catch (err: any) {
      toastService.error(err?.message || "Failed to load Earned Leave history");
      setHistoryData(null);
    } finally {
      setLoading(false);
    }
  };

  const handleYearChange = (year: number) => {
    setSelectedYear(year);
    if (empNo) {
      fetchHistory(empNo, year);
    }
  };

  const summary = historyData?.summary;
  const monthlyDetails = historyData?.monthlyDetails || [];

  const monthColumns = [
    {
      title: "Month",
      dataIndex: "monthName",
      key: "monthName",
      render: (val: string) => <strong>{val}</strong>,
    },
    {
      title: "Eligible Days",
      dataIndex: "eligibleWorkingDays",
      key: "eligibleWorkingDays",
      render: (val: number, record: any) => {
        const days = Number(val ?? record.presentDays ?? 0);
        return (
          <Tooltip title={`Present: ${record.presentDays || 0}, On Duty: ${record.onDutyDays || 0}, Holiday: ${record.holidayDays || 0}, Working: ${record.holidayWorkedDays || 0}, Half Day: ${record.halfDays || 0}`}>
            <span style={{ fontWeight: 600, color: days >= 19 ? "#059669" : "#dc2626", cursor: "pointer" }}>
              {days.toFixed(1)}
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: "Breakdown (P / OD / Hol / Wk / HD)",
      key: "breakdown",
      render: (_: any, record: any) => (
        <span style={{ fontSize: 12, color: "#475569" }}>
          P: <strong>{Number(record.presentDays || 0).toFixed(1)}</strong> | OD: <strong>{Number(record.onDutyDays || 0).toFixed(1)}</strong> | Hol: <strong>{record.holidayDays || 0}</strong> | Wk: <strong>{record.holidayWorkedDays || 0}</strong> | HD: <strong>{Number(record.halfDays || 0).toFixed(1)}</strong>
        </span>
      ),
    },
    {
      title: "Total Working Days",
      dataIndex: "totalWorkingDays",
      key: "totalWorkingDays",
      render: (val: number) => val || 0,
    },
    {
      title: "Absent Days",
      dataIndex: "absentDays",
      key: "absentDays",
      render: (val: number) => Number(val || 0).toFixed(1),
    },
    {
      title: "Eligibility (≥19 Days)",
      dataIndex: "isEligible",
      key: "isEligible",
      render: (eligible: boolean) =>
        eligible ? (
          <Tag color="success" icon={<CheckCircleOutlined />}>
            Eligible
          </Tag>
        ) : (
          <Tag color="default" icon={<CloseCircleOutlined />}>
            Not Eligible
          </Tag>
        ),
    },
  ];

  return (
    <Modal
      title={
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingRight: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <CalendarOutlined style={{ color: "#1677ff", fontSize: 20 }} />
            <span style={{ fontSize: 16, fontWeight: 600 }}>
              Earned Leave History & Month-wise Details
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Text type="secondary" style={{ fontSize: 13 }}>Calculation Year:</Text>
            <Select
              value={selectedYear}
              onChange={handleYearChange}
              style={{ width: 110 }}
              size="middle"
            >
              {[2024, 2025, 2026, 2027, 2028].map((y) => (
                <Option key={y} value={y}>
                  {y}
                </Option>
              ))}
            </Select>
          </div>
        </div>
      }
      open={open}
      onCancel={onCancel}
      footer={null}
      width={1050}
      centered
      destroyOnHidden
    >
      <Spin spinning={loading}>
        {summary && (
          <Card
            size="small"
            style={{ marginBottom: 16, background: "#f8fafc", borderRadius: 8, borderColor: "#e2e8f0" }}
          >
            <Descriptions size="small" column={{ xs: 1, sm: 2, md: 4 }}>
              <Descriptions.Item label="Emp ID">
                <Text strong style={{ color: "#0284c7" }}>{summary.empNo}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Employee Name">
                <Text strong>{summary.empName}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Department">
                {summary.department || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Designation">
                {summary.designation || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Branch">
                {summary.branch || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Category">
                <Tag color={summary.category?.toUpperCase()?.includes("STAFF") ? "purple" : "green"}>
                  {summary.category || "Worker"}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Date of Joining">
                {summary.dateOfJoining || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Threshold Status">
                {summary.isEligible ? (
                  <Tag color="success">Eligible (≥ 240 Days)</Tag>
                ) : (
                  <Tag color="warning">Less than 240 Days</Tag>
                )}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        )}

        {/* 12 Months Visual Breakdown */}
        <div style={{ marginBottom: 12 }}>
          <Text strong style={{ fontSize: 14 }}>
            Monthly Attendance Breakdown ({selectedYear})
          </Text>
        </div>

        <div className="month-grid">
          {monthlyDetails.map((m: any) => {
            const days = Number(m.eligibleWorkingDays ?? m.presentDays ?? 0);
            return (
              <Tooltip
                key={m.monthNumber}
                title={`Present: ${m.presentDays || 0}, On Duty: ${m.onDutyDays || 0}, Holiday: ${m.holidayDays || 0}, Working: ${m.holidayWorkedDays || 0}, Half Day: ${m.halfDays || 0}`}
              >
                <div
                  className={`month-cell ${m.isEligible ? "eligible" : ""}`}
                >
                  <div className="month-cell-title">{m.monthName}</div>
                  <div className="month-cell-present">
                    {days.toFixed(1)}{" "}
                    <span style={{ fontSize: 11, fontWeight: 400, color: "#64748b" }}>days</span>
                  </div>
                  <div className="month-cell-badge">
                    {m.isEligible ? (
                      <Tag color="success" style={{ margin: 0 }}>
                        Eligible (≥19)
                      </Tag>
                    ) : (
                      <Tag color="default" style={{ margin: 0 }}>
                        &lt; 19 Days
                      </Tag>
                    )}
                  </div>
                </div>
              </Tooltip>
            );
          })}
        </div>

        {/* Calculation Summary Highlights */}
        {summary && (
          <Row gutter={[10, 10]} style={{ marginBottom: 16 }}>
            <Col xs={12} sm={6} md={3}>
              <Card size="small" style={{ textAlign: "center", background: "#f0f9ff", borderRadius: 8, height: "100%" }}>
                <Text type="secondary" style={{ fontSize: 11 }}>Total Working</Text>
                <Title level={4} style={{ margin: "4px 0 0", color: "#0284c7" }}>
                  {Number(summary.totalWorkingDays || 0).toFixed(1)}
                </Title>
              </Card>
            </Col>
            <Col xs={12} sm={6} md={3}>
              <Card size="small" style={{ textAlign: "center", background: "#fefce8", borderRadius: 8, height: "100%" }}>
                <Text type="secondary" style={{ fontSize: 11 }}>Remaining Days</Text>
                <Title level={4} style={{ margin: "4px 0 0", color: "#ca8a04" }}>
                  {Number(summary.remainingDays || 0).toFixed(1)}
                </Title>
              </Card>
            </Col>
            <Col xs={12} sm={6} md={3}>
              <Card size="small" style={{ textAlign: "center", background: "#f0fdf4", borderRadius: 8, height: "100%" }}>
                <Text type="secondary" style={{ fontSize: 11 }}>Cal. Working</Text>
                <Title level={4} style={{ margin: "4px 0 0", color: "#16a34a" }}>
                  {Number(summary.calendarYearWorkingDays || 0).toFixed(1)}
                </Title>
              </Card>
            </Col>
            <Col xs={12} sm={6} md={3}>
              <Card size="small" style={{ textAlign: "center", background: "#faf5ff", borderRadius: 8, height: "100%" }}>
                <Text type="secondary" style={{ fontSize: 11 }}>EL Days Earned</Text>
                <Title level={4} style={{ margin: "4px 0 0", color: "#9333ea" }}>
                  {Number(summary.elDays || 0)}
                </Title>
              </Card>
            </Col>
            <Col xs={12} sm={6} md={3}>
              <Card size="small" style={{ textAlign: "center", background: "#f0fdf4", borderRadius: 8, height: "100%" }}>
                <Text type="secondary" style={{ fontSize: 11 }}>EL Avail</Text>
                <Title level={4} style={{ margin: "4px 0 0", color: "#059669" }}>
                  {Number(summary.elAvailableDays || 0)}
                </Title>
              </Card>
            </Col>
            <Col xs={12} sm={6} md={3}>
              <Card size="small" style={{ textAlign: "center", background: "#ecfeff", borderRadius: 8, height: "100%" }}>
                <Text type="secondary" style={{ fontSize: 11 }}>EL Balance Days</Text>
                <Title level={4} style={{ margin: "4px 0 0", color: "#0891b2" }}>
                  {Number(summary.elBalanceDays || 0)}
                </Title>
              </Card>
            </Col>
            <Col xs={12} sm={6} md={3}>
              <Card size="small" style={{ textAlign: "center", background: "#f8fafc", borderRadius: 8, height: "100%" }}>
                <Text type="secondary" style={{ fontSize: 11 }}>Present Salary</Text>
                <Title level={4} style={{ margin: "4px 0 0", color: "#0f172a" }}>
                  ₹{Number(summary.salaryRate || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </Title>
              </Card>
            </Col>
            <Col xs={12} sm={6} md={3}>
              <Card size="small" style={{ textAlign: "center", background: "#fff7ed", borderRadius: 8, height: "100%" }}>
                <Text type="secondary" style={{ fontSize: 11 }}>EL Paid Amount</Text>
                <Title level={4} style={{ margin: "4px 0 0", color: "#ea580c" }}>
                  ₹{Number(summary.elPaidAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </Title>
              </Card>
            </Col>
          </Row>
        )}

        <Table
          size="small"
          columns={monthColumns}
          dataSource={monthlyDetails}
          rowKey="monthNumber"
          pagination={false}
          style={{ marginTop: 8 }}
        />
      </Spin>
    </Modal>
  );
};

export default ViewEarnedLeaveHistoryModal;
