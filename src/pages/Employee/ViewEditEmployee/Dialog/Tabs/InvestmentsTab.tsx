import React, { useEffect, useState } from "react";
import { Card, Spin, Empty, Typography, Row, Col, Alert, Table, Tag } from "antd";
import { employeeTabsService } from "../../../../../services/api.services";

const { Title, Text } = Typography;

interface InvestmentsTabProps {
  empNo: string;
}

const InvestmentsTab: React.FC<InvestmentsTabProps> = ({ empNo }) => {
  const [loading, setLoading] = useState(true);
  const [declarations, setDeclarations] = useState<any[]>([]);
  const [poi, setPoi] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Use current financial year
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const fyYear = currentMonth >= 3 ? `${currentYear}-${currentYear + 1}` : `${currentYear - 1}-${currentYear}`;

  useEffect(() => {
    if (empNo) {
      fetchInvestments();
    }
  }, [empNo]);

  const fetchInvestments = async () => {
    try {
      setLoading(true);
      setError(null);
      const [declData, poiData] = await Promise.allSettled([
        employeeTabsService.getItDeclarations(empNo, fyYear),
        employeeTabsService.getPoi(empNo, fyYear)
      ]);

      if (declData.status === "fulfilled" && declData.value?.data) {
        setDeclarations(Array.isArray(declData.value.data) ? declData.value.data : [declData.value.data]);
      }
      if (poiData.status === "fulfilled" && poiData.value?.data) {
        setPoi(Array.isArray(poiData.value.data) ? poiData.value.data : [poiData.value.data]);
      }
    } catch (err: any) {
      setError("Failed to fetch investment details");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div style={{ textAlign: "center", padding: "40px" }}><Spin size="large" /></div>;
  }

  if (error) {
    return <Alert message="Error" description={error} type="error" showIcon style={{ marginTop: 16 }} />;
  }

  const columns = [
    { title: "Section", dataIndex: "section", key: "section" },
    { title: "Description", dataIndex: "description", key: "description" },
    { title: "Declared Amount", dataIndex: "declaredAmount", key: "declaredAmount", render: (v: number) => `₹${v?.toLocaleString() || 0}` },
    { title: "Approved Amount", dataIndex: "approvedAmount", key: "approvedAmount", render: (v: number) => `₹${v?.toLocaleString() || 0}` },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status: string) => {
        let color = "default";
        if (status === "APPROVED") color = "success";
        if (status === "PENDING") color = "processing";
        if (status === "REJECTED") color = "error";
        return <Tag color={color}>{status || "N/A"}</Tag>;
      }
    }
  ];

  return (
    <Card style={{ marginTop: 16, borderRadius: "8px", border: "1px solid #e5e7eb" }}>
      <Title level={4}>Investments & Tax Declarations (FY {fyYear})</Title>

      <Row gutter={[24, 24]}>
        <Col span={24}>
          <Title level={5} style={{ borderBottom: "2px solid #e2e8f0", paddingBottom: 8, color: "#334155" }}>
            IT Declarations
          </Title>
          {declarations.length > 0 ? (
            <Table
              dataSource={declarations}
              columns={columns}
              rowKey="id"
              pagination={false}
              size="small"
            />
          ) : (
            <Empty description="No IT Declarations filed for this financial year." />
          )}
        </Col>

        <Col span={24}>
          <Title level={5} style={{ borderBottom: "2px solid #e2e8f0", paddingBottom: 8, color: "#334155", marginTop: 16 }}>
            Proof of Investments (POI)
          </Title>
          {poi.length > 0 ? (
            <Table
              dataSource={poi}
              columns={columns}
              rowKey="id"
              pagination={false}
              size="small"
            />
          ) : (
            <Empty description="No Proof of Investments submitted." />
          )}
        </Col>
      </Row>
    </Card>
  );
};

export default InvestmentsTab;
