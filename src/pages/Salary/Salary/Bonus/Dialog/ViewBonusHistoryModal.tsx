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
  GiftOutlined,
  UserOutlined,
  CalendarOutlined,
  DollarOutlined,
  PercentageOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { bonusCalculationService } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";

const { Title, Text } = Typography;

interface ViewBonusHistoryModalProps {
  open: boolean;
  recordId: number | null;
  onCancel: () => void;
}

const ViewBonusHistoryModal: React.FC<ViewBonusHistoryModalProps> = ({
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
      const res = await bonusCalculationService.getBonusDetail(id);
      if (res?.status === "success" || res?.data) {
        setData(res.data || res);
      } else {
        toastService.error("Failed to load bonus details");
      }
    } catch (err: any) {
      toastService.error(err || "Failed to load bonus details");
    } finally {
      setLoading(false);
    }
  };

  const monthColumns: ColumnsType<any> = [
    {
      title: "#",
      dataIndex: "monthIndex",
      key: "monthIndex",
      width: 70,
      align: "center",
      render: (idx) => <Text strong type="secondary">M{idx}</Text>,
    },
    {
      title: "Month (YYYY-MM)",
      dataIndex: "monthName",
      key: "monthName",
      render: (name) => (
        <Tag color="blue" style={{ fontWeight: 500, fontSize: 12 }}>
          {name || "-"}
        </Tag>
      ),
    },
    {
      title: "Worked Days",
      dataIndex: "workedDays",
      key: "workedDays",
      align: "center",
      width: 130,
      render: (days) => (
        <Text strong style={{ color: Number(days || 0) > 0 ? "#0f172a" : "#94a3b8" }}>
          {days != null && Number(days) > 0 ? `${Number(days).toFixed(1)} days` : "-"}
        </Text>
      ),
    },
    {
      title: "Earning Salary",
      dataIndex: "amount",
      key: "amount",
      align: "right",
      render: (amt) => (
        <Text strong style={{ color: Number(amt || 0) > 0 ? "#0f172a" : "#94a3b8" }}>
          ₹{Number(amt || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
        </Text>
      ),
    },
  ];

  const getStatusTag = (status?: string, isPaid?: boolean) => {
    if (isPaid || status === "PAID") {
      return (
        <Tag color="success" icon={<CheckCircleOutlined />}>
          PAID
        </Tag>
      );
    }
    if (status === "CALCULATED") {
      return (
        <Tag color="processing" icon={<ClockCircleOutlined />}>
          CALCULATED
        </Tag>
      );
    }
    return <Tag color="warning">PENDING</Tag>;
  };

  return (
    <Modal
      title={
        <Flex align="center" gap="small">
          <GiftOutlined style={{ color: "#1677ff", fontSize: 20 }} />
          <span>Employee Bonus Details & 12-Month History</span>
        </Flex>
      }
      open={open}
      onCancel={onCancel}
      width={840}
      footer={[
        <Button key="close" type="primary" onClick={onCancel}>
          Close
        </Button>,
      ]}
      destroyOnHidden
    >
      <Spin spinning={loading}>
        {data && (
          <div style={{ padding: "8px 0" }}>
            {/* Header profile info */}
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
                <Col xs={24} sm={12}>
                  <Flex align="center" gap="middle">
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: "50%",
                        background: "#e0f2fe",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "#0284c7",
                        fontSize: 20,
                      }}
                    >
                      <UserOutlined />
                    </div>
                    <div>
                      <Title level={5} style={{ margin: 0 }}>
                        {data.empName}
                      </Title>
                      <Space size="small" style={{ marginTop: 2 }}>
                        <Tag color="blue">{data.empNo}</Tag>
                        {getStatusTag(data.status, data.isPaid)}
                      </Space>
                    </div>
                  </Flex>
                </Col>

                <Col xs={24} sm={12}>
                  <Flex vertical align="flex-end" gap={2}>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      <strong>Branch:</strong> {data.branchName} | <strong>Category:</strong> {data.salaryCategoryName}
                    </Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      <strong>Date of Joining:</strong> {data.dateOfJoining || "-"} | <strong>Total Worked Days:</strong>{" "}
                      <span style={{ color: "#0f172a", fontWeight: 600 }}>
                        {data.totalWorkedDays != null ? `${Number(data.totalWorkedDays).toFixed(1)} days` : "-"}
                      </span>
                    </Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      <strong>Bonus Period:</strong> {data.fromMonth} to {data.toMonth} ({data.calculationYear})
                    </Text>
                  </Flex>
                </Col>
              </Row>
            </Card>

            {/* Metric Cards */}
            <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
              <Col xs={12} sm={6}>
                <Card size="small" style={{ textAlign: "center", background: "#f8fafc", borderRadius: 8 }}>
                  <Text type="secondary" style={{ fontSize: 11 }}>Opening Salary</Text>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#475569", marginTop: 2 }}>
                    ₹{Number(data.openingEarningSalary || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </div>
                </Card>
              </Col>
              <Col xs={12} sm={6}>
                <Card size="small" style={{ textAlign: "center", background: "#f0fdf4", borderRadius: 8 }}>
                  <Text type="secondary" style={{ fontSize: 11 }}>Total Earning Per Annum</Text>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#16a34a", marginTop: 2 }}>
                    ₹{Number(data.totalEarningSalary || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </div>
                </Card>
              </Col>
              <Col xs={12} sm={6}>
                <Card size="small" style={{ textAlign: "center", background: "#eff6ff", borderRadius: 8 }}>
                  <Text type="secondary" style={{ fontSize: 11 }}>Bonus Rate</Text>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#2563eb", marginTop: 2 }}>
                    {Number(data.bonusPercentage || 0).toFixed(2)} %
                  </div>
                  <Text type="secondary" style={{ fontSize: 10 }}>
                    ₹{Number(data.bonusAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </Text>
                </Card>
              </Col>
              <Col xs={12} sm={6}>
                <Card size="small" style={{ textAlign: "center", background: "#fff7ed", borderRadius: 8 }}>
                  <Text type="secondary" style={{ fontSize: 11 }}>Ex-Gratia Rate</Text>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#ea580c", marginTop: 2 }}>
                    {Number(data.exGratiaPercentage || 0).toFixed(2)} %
                  </div>
                  <Text type="secondary" style={{ fontSize: 10 }}>
                    ₹{Number(data.exGratiaAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </Text>
                </Card>
              </Col>
            </Row>

            {/* Total Paid Highlight */}
            <Card
              size="small"
              style={{
                marginBottom: 16,
                background: "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)",
                borderRadius: 8,
                color: "#fff",
              }}
            >
              <Flex justify="space-between" align="middle" style={{ padding: "4px 8px" }}>
                <div>
                  <Text style={{ color: "#94a3b8", fontSize: 12 }}>Total Payable / Paid Amount</Text>
                  <div style={{ fontSize: 11, color: "#cbd5e1" }}>
                    Total Earnings × ({Number(data.bonusPercentage || 0).toFixed(2)}% Bonus + {Number(data.exGratiaPercentage || 0).toFixed(2)}% Ex-Gratia)
                  </div>
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: "#4ade80" }}>
                  ₹{Number(data.paidAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </div>
              </Flex>
            </Card>

            <Divider orientation="left" style={{ margin: "12px 0 16px" }}>
              <Text strong style={{ fontSize: 13, color: "#334155" }}>
                12-Month Earning Salary Breakdown
              </Text>
            </Divider>

            <Alert
              type="info"
              showIcon
              message="Earning Salary per month includes only variables marked for Bonus in Master Settings (Basic + DA)."
              style={{ marginBottom: 12, fontSize: 12 }}
            />

            {/* 12 Months Table */}
            <Table
              size="small"
              rowKey="monthIndex"
              columns={monthColumns}
              dataSource={data.monthlyEarnings || []}
              pagination={false}
              bordered
            />

            {data.remarks && (
              <div style={{ marginTop: 12, padding: "8px 12px", background: "#f8fafc", borderRadius: 6 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  <strong>Remarks:</strong> {data.remarks}
                </Text>
              </div>
            )}
          </div>
        )}
      </Spin>
    </Modal>
  );
};

export default ViewBonusHistoryModal;
