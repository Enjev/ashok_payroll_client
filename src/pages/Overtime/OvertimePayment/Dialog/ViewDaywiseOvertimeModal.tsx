import React, { useEffect, useState } from "react";
import {
  Modal,
  Spin,
  Row,
  Col,
  Card,
  Typography,
  Table,
  Tag,
  Divider,
  Button,
  Flex,
  Badge,
  Space,
  Alert,
} from "antd";
import {
  ClockCircleOutlined,
  UserOutlined,
  CalendarOutlined,
  DollarOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { overtimeCalculationService } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";

const { Title, Text } = Typography;

interface ViewDaywiseOvertimeModalProps {
  open: boolean;
  recordId: number | null;
  onCancel: () => void;
}

const ViewDaywiseOvertimeModal: React.FC<ViewDaywiseOvertimeModalProps> = ({
  open,
  recordId,
  onCancel,
}) => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any | null>(null);

  useEffect(() => {
    if (open && recordId) {
      fetchDetails(recordId);
    } else {
      setData(null);
    }
  }, [open, recordId]);

  const fetchDetails = async (id: number) => {
    setLoading(true);
    try {
      const res = await overtimeCalculationService.getDaywiseDetails(id);
      if (res?.status === "success" || res?.data) {
        setData(res.data || res);
      } else {
        toastService.error("Failed to load day-wise overtime details");
      }
    } catch (err: any) {
      toastService.error(err || "Failed to load day-wise overtime details");
    } finally {
      setLoading(false);
    }
  };

  const dayColumns: ColumnsType<any> = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      width: 110,
      render: (val, record) => (
        <div>
          <span style={{ fontWeight: 600, color: "#1e293b" }}>{val}</span>
          <div style={{ fontSize: 11, color: "#64748b" }}>{record.dayOfWeek}</div>
        </div>
      ),
    },
    {
      title: "Shift",
      dataIndex: "shiftName",
      key: "shiftName",
      width: 120,
      render: (name, record) => (
        <div>
          <span style={{ fontWeight: 500, color: "#334155" }}>{name || "-"}</span>
          {record.shiftCode && record.shiftCode !== "-" && (
            <div style={{ fontSize: 11, color: "#94a3b8" }}>({record.shiftCode})</div>
          )}
        </div>
      ),
    },
    {
      title: "Punches (In - Out)",
      key: "punches",
      width: 140,
      align: "center",
      render: (_, record) => {
        if (!record.inTime && !record.outTime) {
          return <span style={{ color: "#94a3b8" }}>-</span>;
        }
        return (
          <span style={{ fontSize: 13, color: "#334155", fontFamily: "monospace" }}>
            {record.inTime || "--:--"} - {record.outTime || "--:--"}
          </span>
        );
      },
    },
    {
      title: "Work Hours",
      dataIndex: "totalWorkHours",
      key: "totalWorkHours",
      align: "right",
      width: 100,
      render: (val) => (
        <span style={{ fontWeight: 500, color: "#334155" }}>
          {val ? `${Number(val).toFixed(2)} hrs` : "-"}
        </span>
      ),
    },
    {
      title: "Overtime",
      dataIndex: "overtimeHours",
      key: "overtimeHours",
      align: "center",
      width: 120,
      render: (hrs, record) => {
        const h = Number(hrs || 0);
        if (h <= 0) return <span style={{ color: "#94a3b8" }}>0 hrs</span>;
        return (
          <Tag color="orange" style={{ fontWeight: 600 }}>
            {h.toFixed(2)} hrs ({record.overtimeMinutes || 0}m)
          </Tag>
        );
      },
    },
    {
      title: "Multiplier",
      dataIndex: "rateMultiplier",
      key: "rateMultiplier",
      align: "center",
      width: 90,
      render: (val) => (
        <Tag color="purple" style={{ fontWeight: 600 }}>
          {val || "1X"}
        </Tag>
      ),
    },
    {
      title: "Daily OT Pay",
      dataIndex: "dailyOvertimeAmount",
      key: "dailyOvertimeAmount",
      align: "right",
      width: 120,
      render: (amt) => {
        const val = Number(amt || 0);
        return (
          <span style={{ fontWeight: 600, color: val > 0 ? "#16a34a" : "#94a3b8" }}>
            ₹{val.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </span>
        );
      },
    },
  ];

  return (
    <Modal
      title={
        <Space size={8} align="center">
          <ClockCircleOutlined style={{ color: "#2563eb", fontSize: 20 }} />
          <span>Day-Wise Overtime Breakdown</span>
        </Space>
      }
      open={open}
      onCancel={onCancel}
      footer={[
        <Button key="close" type="primary" onClick={onCancel}>
          Close
        </Button>,
      ]}
      width={920}
      destroyOnHidden
    >
      {loading ? (
        <div style={{ textAlign: "center", padding: "48px" }}>
          <Spin size="large" tip="Loading overtime breakdown..." />
        </div>
      ) : data ? (
        <div>
          {/* Employee Header Card */}
          <Card
            size="small"
            style={{
              marginBottom: 16,
              background: "#f8fafc",
              borderRadius: 8,
              border: "1px solid #e2e8f0",
            }}
          >
            <Row gutter={[16, 12]} align="middle">
              <Col xs={24} sm={12} md={6}>
                <div style={{ fontSize: 12, color: "#64748b" }}>Employee</div>
                <div style={{ fontWeight: 700, color: "#0f172a", fontSize: 15 }}>
                  {data.empName}
                </div>
                <Tag color="blue" style={{ marginTop: 4, fontWeight: 600 }}>
                  {data.empNo}
                </Tag>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <div style={{ fontSize: 12, color: "#64748b" }}>Category / Type</div>
                <div style={{ fontWeight: 600, color: "#334155" }}>
                  {data.salaryCategoryName || "-"}
                </div>
                <Tag color="cyan" style={{ marginTop: 4 }}>
                  {data.salaryType === "WORKER" ? "Worker (Daily Salary)" : "Staff (Monthly Salary)"}
                </Tag>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <div style={{ fontSize: 12, color: "#64748b" }}>Hourly Rate Formula</div>
                <div style={{ fontWeight: 600, color: "#334155", fontSize: 13 }}>
                  ₹{Number(data.hourlySalary || 0).toFixed(2)} / hr
                </div>
                <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                  {data.salaryType === "WORKER"
                    ? `₹${Number(data.dailySalary || 0).toFixed(2)} ÷ ${Number(data.workingHoursPerDay || 8)}h`
                    : `₹${Number(data.baseSalary || 0).toFixed(2)}/30 ÷ ${Number(data.workingHoursPerDay || 8)}h`}
                </div>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <div style={{ fontSize: 12, color: "#64748b" }}>Total Overtime Pay</div>
                <div style={{ fontWeight: 700, color: "#16a34a", fontSize: 18 }}>
                  ₹{Number(data.totalOvertimeAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </div>
                <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                  {Number(data.totalOvertimeHours || 0).toFixed(2)} hrs @ {data.rateMultiplier || "1X"}
                </div>
              </Col>
            </Row>
          </Card>

          {/* Month Table */}
          <Table
            columns={dayColumns}
            dataSource={data.dayRecords || []}
            rowKey="date"
            pagination={false}
            size="small"
            scroll={{ y: 380 }}
            bordered
          />
        </div>
      ) : (
        <Alert message="No overtime data found for this period" type="info" showIcon />
      )}
    </Modal>
  );
};

export default ViewDaywiseOvertimeModal;
