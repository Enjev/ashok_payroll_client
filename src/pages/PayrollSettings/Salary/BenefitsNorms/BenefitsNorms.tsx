import React, { useState, useEffect } from "react";
import {
  Card,
  Button,
  Spin,
  Row,
  Col,
  Typography,
  Breadcrumb,
  Descriptions,
  Space,
  Empty,
  Grid,
  Flex,
  Switch,
  Table,
} from "antd";
import {
  EditOutlined,
  HomeOutlined,
  SettingOutlined,
  PlusOutlined,
  ArrowLeftOutlined,
  TableOutlined,
  AppstoreOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import AddEditBenefitsNormModal from "./Dialog/AddEditBenefitsNorm";
import "./BenefitsNorms.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

export interface BenefitsNorm {
  id?: number;
  benefitName: string;
  minimumLimit: number;
  ceilingLimit: number;
  employeeContribution: number;
  employerContribution: number;
  employerEPS: number;
  epfAdmin: number;
  edli: number;
  edliAdmin: number;
  effectiveFrom: string;
  createdDateTime?: string;
  createdBy?: string;
  updatedDateTime?: string;
  updatedBy?: string;
}

const BenefitsNormsPage: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Benefits Norms");

  const [modalOpen, setModalOpen] = useState(false);
  const [settingsList, setSettingsList] = useState<BenefitsNorm[]>([]);
  const [editingSetting, setEditingSetting] = useState<BenefitsNorm | null>(null);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "card">("table");

  useEffect(() => {
    fetchCurrentSettings();
  }, []);

  const fetchCurrentSettings = async () => {
    try {
      setLoading(true);
      const response = await superAdmin.getCurrentActiveBenefitsNorms();
      if (response.status === "success" && response.data) {
        setSettingsList(response.data);
      } else {
        setSettingsList([]);
        toastService.warning(response.message || "No active Benefits Norms found");
      }
    } catch (error: any) {
      setSettingsList([]);
      if (error?.response?.status === 404) {
        toastService.warning("No active Benefits Norms found. Please create one.");
      } else {
        toastService.error(error?.response?.data?.message || "Failed to load benefits norms");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEditClick = (record: BenefitsNorm) => {
    setEditingSetting(record);
    setModalOpen(true);
  };

  const handleSave = () => {
    setEditingSetting(null);
    setModalOpen(false);
    fetchCurrentSettings();
  };

  const handleCancel = () => {
    setEditingSetting(null);
    setModalOpen(false);
  };

  const columns = [
    {
      title: "Benefit Name",
      dataIndex: "benefitName",
      key: "benefitName",
      render: (text: string) => <strong>{text}</strong>,
    },
    {
      title: "Min.Limit",
      dataIndex: "minimumLimit",
      key: "minimumLimit",
    },
    {
      title: "Ceiling Limit",
      dataIndex: "ceilingLimit",
      key: "ceilingLimit",
    },
    {
      title: "Employee Cont. (%)",
      dataIndex: "employeeContribution",
      key: "employeeContribution",
    },
    {
      title: "Employer Cont. (%)",
      dataIndex: "employerContribution",
      key: "employerContribution",
    },
    {
      title: "Employer EPS (%)",
      dataIndex: "employerEPS",
      key: "employerEPS",
    },
    {
      title: "EPF Admin (%)",
      dataIndex: "epfAdmin",
      key: "epfAdmin",
    },
    {
      title: "EDLI (%)",
      dataIndex: "edli",
      key: "edli",
    },
    {
      title: "EDLI Admin (%)",
      dataIndex: "edliAdmin",
      key: "edliAdmin",
    },
    {
      title: "Effective From",
      dataIndex: "effectiveFrom",
      key: "effectiveFrom",
      render: (val: string) => new Date(val).toLocaleDateString(),
    },
    {
      title: "",
      key: "action",
      render: (_: any, record: BenefitsNorm) => (
        <Button
          type="text"
          icon={<EditOutlined style={{ color: "var(--button-bg)" }} />}
          onClick={() => handleEditClick(record)}
        />
      ),
    },
  ];

  return (
    <div className="benefits-norms-container">
      {/* Header with Back Button, Breadcrumb, and View Toggle */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
            <Flex align="center" gap="large">
              <span
                onClick={() => navigate("/payrollsettings")}
                style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
              >
                <ArrowLeftOutlined /> Back
              </span>
              <div>
                <Title level={2} style={{ margin: 0 }}>
                  Benefits Norms
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Payroll Settings",
                      onClick: () => navigate("/payrollsettings"),
                    },
                    { title: "Benefits Norms" },
                  ]}
                />
              </div>
            </Flex>
            <Flex align="center" gap="middle">
              {!isMobile && (
                <Space>
                  <TableOutlined />
                  <Switch
                    checked={viewMode === "table"}
                    onChange={(checked) =>
                      setViewMode(checked ? "table" : "card")
                    }
                    checkedChildren="Table"
                    unCheckedChildren="Card"
                  />
                  <AppstoreOutlined />
                </Space>
              )}
            </Flex>
          </Flex>
        </Col>
      </Row>

      {/* Loading Spinner */}
      {loading && (
        <div className="benefits-norms-loading">
          <Spin size="large" tip="Loading..." />
        </div>
      )}

      {/* Main Content */}
      {!loading && (
        <Row gutter={[24, 24]}>
          {settingsList && settingsList.length > 0 ? (
            <>
              {/* Settings Cards */}
              {viewMode === "card" &&
                settingsList.map((setting) => (
                  <Col xs={24} key={setting.id || setting.benefitName}>
                    <Card className="benefits-norms-card">
                      <div className="benefits-norms-card-header">
                        <Title level={3}>{setting.benefitName} Settings</Title>
                        <Button
                          type="primary"
                          icon={<EditOutlined />}
                          onClick={() => handleEditClick(setting)}
                        >
                          Edit Settings
                        </Button>
                      </div>

                      <Descriptions
                        bordered
                        size={isMobile ? "small" : "default"}
                        column={isMobile ? 1 : 2}
                        className="benefits-norms-descriptions"
                      >
                        <Descriptions.Item label="Benefit Name">
                          {setting.benefitName}
                        </Descriptions.Item>
                        <Descriptions.Item label="Minimum Limit">
                          {setting.minimumLimit}
                        </Descriptions.Item>
                        <Descriptions.Item label="Ceiling Limit">
                          {setting.ceilingLimit}
                        </Descriptions.Item>
                        <Descriptions.Item label="Employee Contribution">
                          {setting.employeeContribution}%
                        </Descriptions.Item>
                        <Descriptions.Item label="Employer Contribution">
                          {setting.employerContribution}%
                        </Descriptions.Item>
                        <Descriptions.Item label="Employer EPS">
                          {setting.employerEPS}%
                        </Descriptions.Item>
                        <Descriptions.Item label="EPF Admin">
                          {setting.epfAdmin}%
                        </Descriptions.Item>
                        <Descriptions.Item label="EDLI">
                          {setting.edli}%
                        </Descriptions.Item>
                        <Descriptions.Item label="EDLI Admin">
                          {setting.edliAdmin}%
                        </Descriptions.Item>
                        <Descriptions.Item label="Effective From">
                          {new Date(setting.effectiveFrom).toLocaleDateString()}
                        </Descriptions.Item>
                        {setting.updatedDateTime && (
                          <Descriptions.Item label="Last Updated">
                            {new Date(setting.updatedDateTime).toLocaleDateString()}
                          </Descriptions.Item>
                        )}
                      </Descriptions>
                    </Card>
                  </Col>
                ))}

              {/* Table View */}
              {viewMode === "table" && (
                <Col xs={24}>
                  <Card className="benefits-norms-card">
                    <div className="benefits-norms-card-header" style={{ marginBottom: 16 }}>
                      <Title level={3}>Benefits Norms</Title>
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={() => {
                          setEditingSetting(null);
                          setModalOpen(true);
                        }}
                      >
                        Add New
                      </Button>
                    </div>
                    <Table
                      columns={columns}
                      dataSource={settingsList}
                      rowKey={(record: BenefitsNorm) => record.id?.toString() || record.benefitName}
                      pagination={false}
                      scroll={{ x: "max-content" }}
                    />
                  </Card>
                </Col>
              )}
            </>
          ) : (
            <>
              {/* No Settings Card */}
              <Col xs={24}>
                <Card className="benefits-norms-card">
                  <Empty
                    description="No Benefits Norms Settings Found"
                    style={{ margin: "40px 0" }}
                  >
                    <Button
                      type="primary"
                      size="large"
                      icon={<PlusOutlined />}
                      onClick={() => {
                        setEditingSetting(null);
                        setModalOpen(true);
                      }}
                    >
                      Create First Settings
                    </Button>
                  </Empty>
                </Card>
              </Col>
            </>
          )}
        </Row>
      )}

      {/* Add/Edit Modal */}
      <AddEditBenefitsNormModal
        open={modalOpen}
        data={editingSetting}
        onSave={handleSave}
        onCancel={handleCancel}
      />
    </div>
  );
};

export default BenefitsNormsPage;
