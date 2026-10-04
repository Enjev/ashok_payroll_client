import React, { useState } from "react";
import { Breadcrumb, Button, Card, Col, Flex, Form, Grid, Row, Table, Typography, Tag, Space, Select, Switch } from "antd";
import { ArrowLeftOutlined, HomeOutlined, SearchOutlined, ReloadOutlined, TableOutlined, AppstoreOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { superAdmin, Salary } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import dayjs from "dayjs";
import { useEffect } from "react";
import "../../../Shift/Shift.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface AuditLogRecord {
  revType: string;
  assignmentId: number;
  totalSalary: number;
  incrementAmount: number;
  effectiveDate: string;
  effectiveTo: string | null;
  status: string;
  approvedAt: string | null;
  approvedBy: string | null;
  revisionDate: string | null;
}

const SalaryAuditLogs: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [loading, setLoading] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [subordinates, setSubordinates] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [form] = Form.useForm();
  
  const selectedBranchId = Form.useWatch("branchId", form);
  const filteredSubordinates = selectedBranchId
    ? subordinates.filter((emp: any) => emp.branchId === selectedBranchId)
    : subordinates;

  const loadFilters = async () => {
    try {
      const [subRes, branchRes] = await Promise.all([
        superAdmin.getSubordinates(),
        superAdmin.getActiveBranches()
      ]);
      setSubordinates(subRes?.data || []);
      setBranches(branchRes?.data || []);
    } catch (_error) {
      // Silently fail - subordinates will be empty
    }
  };

  useEffect(() => {
    loadFilters();
  }, []);

  const handleSearch = async () => {
    const { empNo } = form.getFieldsValue();
    if (!empNo) {
      toastService.warning("Please enter an Employee Number to view their audit logs.");
      return;
    }

    setLoading(true);
    try {
      const response = await Salary.getAssignmentAuditHistory(empNo);
      const data = response?.data || response;
      setAuditLogs(Array.isArray(data) ? data : []);
    } catch (error: any) {
      const msg = error?.response?.data?.message || error?.message || "Failed to load audit logs. Please try again.";
      toastService.error(msg);
      setAuditLogs([]);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    form.resetFields();
    setAuditLogs([]);
  };

  const columns = [
    {
      title: "Action",
      dataIndex: "revType",
      key: "revType",
      width: 100,
      render: (type: string) => {
        let color = "blue";
        if (type === "ADD") color = "green";
        if (type === "MOD") color = "orange";
        if (type === "DEL") color = "red";
        return <Tag color={color}>{type}</Tag>;
      },
    },
    {
      title: "Date Modified",
      dataIndex: "revisionDate",
      key: "revisionDate",
      width: 150,
      render: (date: string) => (date ? dayjs(date).format("YYYY-MM-DD hh:mm:ss A") : "-"),
    },
    {
      title: "Effective From",
      dataIndex: "effectiveDate",
      key: "effectiveDate",
      width: 120,
    },
    {
      title: "Effective To",
      dataIndex: "effectiveTo",
      key: "effectiveTo",
      width: 120,
      render: (date: string) => date || "Current",
    },
    {
      title: "Total Salary",
      dataIndex: "totalSalary",
      key: "totalSalary",
      width: 120,
      render: (val: number) => `₹${(val || 0).toFixed(2)}`,
    },
    {
      title: "Increment",
      dataIndex: "incrementAmount",
      key: "incrementAmount",
      width: 120,
      render: (val: number) => (
        <span style={{ color: val > 0 ? "green" : "inherit", fontWeight: val > 0 ? "bold" : "normal" }}>
          {val > 0 ? `+₹${val.toFixed(2)}` : "-"}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (status: string) => (
        <Tag color={status === "ACTIVE" ? "green" : status === "REVISED" ? "orange" : "default"}>{status}</Tag>
      ),
    },
  ];

  const renderCardView = (data: AuditLogRecord[]) => {
    if (data.length === 0) return null;
    return (
      <Row gutter={[16, 16]}>
        {data.map((record, idx) => (
          <Col xs={24} sm={12} md={8} lg={6} key={`audit-card-${record.assignmentId}-${idx}`}>
            <Card
              hoverable
              size="small"
              title={
                <span style={{ fontWeight: 600 }}>Revision Type: {record.revType}</span>
              }
              extra={<Tag color={record.status === "APPROVED" ? "green" : record.status === "REJECTED" ? "red" : "orange"}>{record.status}</Tag>}
              style={{ borderRadius: 8, border: '1px solid #f0f0f0' }}
            >
              <div style={{ fontSize: "13px", lineHeight: "1.9" }}>
                <div><span style={{ color: '#8c8c8c' }}>Total Salary:</span> <span style={{ fontWeight: 500 }}>₹{record.totalSalary.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span></div>
                {record.incrementAmount > 0 && (
                  <div><span style={{ color: '#8c8c8c' }}>Increment:</span> <span style={{ color: '#52c41a', fontWeight: 500 }}>+₹{record.incrementAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span></div>
                )}
                <div><span style={{ color: '#8c8c8c' }}>Effective Date:</span> {dayjs(record.effectiveDate).format("YYYY-MM-DD")}</div>
                <div><span style={{ color: '#8c8c8c' }}>Revised On:</span> {record.revisionDate ? dayjs(record.revisionDate).format("YYYY-MM-DD") : "-"}</div>
                {record.approvedBy && (
                  <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed #f0f0f0' }}>
                    <div><span style={{ color: '#8c8c8c' }}>Approved By:</span> {record.approvedBy}</div>
                    <div><span style={{ color: '#8c8c8c' }}>Approved At:</span> {record.approvedAt ? dayjs(record.approvedAt).format("YYYY-MM-DD hh:mm A") : "-"}</div>
                  </div>
                )}
              </div>
            </Card>
          </Col>
        ))}
      </Row>
    );
  };

  return (
    <div className={isMobile ? "shift-page-container-mobile" : "shift-page-container"}>
      <Row gutter={[16, 16]} align="middle" className="shift-header-row">
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                <Flex align="center" gap="large">
                  <span
                    onClick={() => navigate(-1)}
                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                  >
                    <ArrowLeftOutlined /> Back
                  </span>
                  <div>
                    <Title level={3} className="shift-title">
                      Salary Audit Logs
                    </Title>
                    <Breadcrumb
                      className="shift-breadcrumb-pointer"
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        { title: "Salary", onClick: () => navigate("/salary") },
                        { title: "Assignments", onClick: () => navigate("/salary/assignment") },
                        { title: "Audit Logs" },
                      ]}
                    />
                  </div>
                </Flex>
                <Space>
                  <TableOutlined />
                  <Switch
                    checked={viewMode === "table"}
                    onChange={(checked) => setViewMode(checked ? "table" : "card")}
                    checkedChildren="Table"
                    unCheckedChildren="Card"
                  />
                  <AppstoreOutlined />
                </Space>
              </Flex>
            </Flex>
          ) : (
            <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
              <Flex align="center" gap="large">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={2} className="shift-title">
                    Salary Audit Logs
                  </Title>
                  <Breadcrumb
                    className="shift-breadcrumb-pointer"
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Assignments", onClick: () => navigate("/salary/assignment") },
                      { title: "Audit Logs" },
                    ]}
                  />
                </div>
              </Flex>
              <Space>
                <TableOutlined />
                <Switch
                  checked={viewMode === "table"}
                  onChange={(checked) => setViewMode(checked ? "table" : "card")}
                  checkedChildren="Table"
                  unCheckedChildren="Card"
                />
                <AppstoreOutlined />
              </Space>
            </Flex>
          )}
        </Col>
      </Row>

      <Card style={{ marginBottom: 24 }}>
        <Form form={form} layout="vertical">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', alignItems: 'end' }}>
              <Form.Item name="branchId" label="Branch" style={{ marginBottom: 0 }}>
                <Select placeholder="Select Branch" allowClear showSearch optionFilterProp="children">
                  {branches.map(b => (
                    <Select.Option key={b.branchId} value={b.branchId}>
                      {b.branchName}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
              <Form.Item
                name="empNo"
                label="My Reportees"
                style={{ marginBottom: 0 }}
                rules={[{ required: true, message: "Please select an employee!" }]}
              >
                <Select
                  placeholder="Select Employee"
                  allowClear
                  showSearch
                  optionFilterProp="children"
                >
                  {filteredSubordinates.map((emp: any) => (
                    <Select.Option key={emp.empNo} value={emp.empNo}>
                      {emp.empName} ({emp.empNo})
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
              <Form.Item label={<span style={{ visibility: "hidden" }}>Actions</span>} style={{ marginBottom: 0 }}>
                <Space wrap>
                  <Button
                    type="primary"
                    icon={<SearchOutlined />}
                    onClick={handleSearch}
                    loading={loading}
                    style={{ height: "32px" }}
                  >
                    Apply
                  </Button>
                  <Button
                    icon={<ReloadOutlined />}
                    onClick={handleReset}
                    style={{ height: "32px" }}
                  >
                    Reset
                  </Button>
                </Space>
              </Form.Item>
          </div>
        </Form>
      </Card>

      <Card>
        {auditLogs.length === 0 ? (
          <div style={{ textAlign: "center", padding: 48, color: "#8c8c8c" }}>
            No audit logs found for the selected employee.
          </div>
        ) : viewMode === "table" ? (
          <Table
            columns={columns}
            dataSource={auditLogs}
            rowKey={(record, idx) => `audit-${record.assignmentId}-${idx}`}
            loading={loading}
            pagination={{ pageSize: 15 }}
            bordered
            size="middle"
          />
        ) : (
          renderCardView(auditLogs)
        )}
      </Card>
    </div>
  );
};

export default SalaryAuditLogs;
