import React, { useEffect, useState } from "react";
import {
  App,
  Breadcrumb,
  Button,
  Card,
  Col,
  Form,
  Input,
  Row,
  Space,
  Table,
  Typography,
  Grid,
  Popconfirm,
  Flex,
  Modal,
  Tooltip,
} from "antd";
import { ArrowLeftOutlined, HomeOutlined, PlusOutlined, SaveOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface LoanType {
  lookupId: number;
  lookupValue: string;
}

const ManageLoanTypes: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const [form] = Form.useForm();
  const [loanTypes, setLoanTypes] = useState<LoanType[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchLoanTypes = async () => {
    setLoading(true);
    try {
      const res = await superAdmin.getCommonLookups("LOAN_TYPE");
      setLoanTypes(res?.data || res || []);
    } catch (err) {
      toastService.error("Failed to fetch loan types");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLoanTypes();
  }, []);

  const handleFinish = async (values: any) => {
    try {
      if (editingId !== null) {
        // Edit mode
        await superAdmin.updateCommonLookup(editingId, {
          categoryCode: "LOAN_TYPE",
          lookupValue: values.name,
          isActive: true
        });
        toastService.success("Loan type updated successfully!");
        setEditingId(null);
      } else {
        // Add mode
        await superAdmin.createCommonLookup({
          categoryCode: "LOAN_TYPE",
          lookupValue: values.name,
          isActive: true
        });
        toastService.success("New loan type added successfully!");
      }
      form.resetFields();
      fetchLoanTypes();
    } catch (err: any) {
      toastService.error(err?.response?.data?.message || err?.message || "Failed to save loan type");
    }
  };

  const handleEdit = (record: LoanType) => {
    setEditingId(record.lookupId);
    form.setFieldsValue({
      name: record.lookupValue,
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    form.resetFields();
  };

  const handleDelete = async (id: number) => {
    try {
      await superAdmin.deleteCommonLookup(id);
      toastService.success("Loan type deleted successfully!");
      if (editingId === id) {
        handleCancelEdit();
      }
      fetchLoanTypes();
    } catch (err: any) {
      Modal.warning({
        title: "Cannot Delete Loan Type",
        content: err?.response?.data?.message || err?.message || "This loan type might be currently assigned to one or more employee loans.",
      });
    }
  };

  const columns = [
    {
      title: "Loan Type Name",
      dataIndex: "lookupValue",
      key: "lookupValue",
    },
    {
      title: "Actions",
      key: "actions",
      width: 120,
      align: "center" as const,
      render: (_: any, record: LoanType) => (
        <Space>
          <Tooltip title="Edit">
            <Button
              type="text"
              icon={<EditOutlined style={{ color: "#1890ff", fontSize: 16 }} />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>
          <Popconfirm
            title="Are you sure you want to delete this loan type?"
            onConfirm={() => handleDelete(record.lookupId)}
            okText="Yes"
            cancelText="No"
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: isMobile ? 16 : 24 }} className="salary-loans-page">
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex align="center" gap="large">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={3} style={{ margin: 0 }}>
                    Manage Loan Types
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Loans", onClick: () => navigate("/salary/loans") },
                      { title: "Loan Types" },
                    ]}
                  />
                </div>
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
                  <Title level={2} style={{ margin: 0 }}>
                    Manage Loan Types
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Loans", onClick: () => navigate("/salary/loans") },
                      { title: "Loan Types" },
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      <Row gutter={[24, 24]}>
        <Col xs={24} lg={8}>
          <Card
            title={editingId !== null ? "Edit Loan Type" : "Add New Loan Type"}
            variant="borderless"
            style={{ boxShadow: "0 4px 12px rgba(0, 0, 0, 0.05)" }}
          >
            <Form form={form} layout="vertical" onFinish={handleFinish}>
              <Form.Item
                name="name"
                label="Loan Type Name"
                rules={[{ required: true, message: "Please enter the loan type name" }]}
              >
                <Input placeholder="e.g., Vehicle Loan" />
              </Form.Item>

              <Form.Item style={{ marginBottom: 0, marginTop: 24 }}>
                <Space style={{ width: "100%", justifyContent: "flex-end" }}>
                  {editingId !== null && (
                    <Button onClick={handleCancelEdit}>Cancel</Button>
                  )}
                  <Button type="primary" htmlType="submit" icon={editingId !== null ? <SaveOutlined /> : <PlusOutlined />}>
                    {editingId !== null ? "Save Changes" : "Add Loan Type"}
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={16}>
          <Card
            title="Configured Loan Types"
            variant="borderless"
            style={{ boxShadow: "0 4px 12px rgba(0, 0, 0, 0.05)" }}
          >
            <Table
              rowKey="lookupId"
              dataSource={loanTypes}
              columns={columns}
              loading={loading}
              pagination={{ pageSize: 10 }}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default ManageLoanTypes;
