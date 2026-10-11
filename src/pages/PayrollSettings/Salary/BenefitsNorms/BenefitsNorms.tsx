import React, { useState, useEffect } from "react";
import dayjs from "dayjs";
import {
  Card,
  Button,
  Row,
  Col,
  Typography,
  Breadcrumb,
  Space,
  Empty,
  Grid,
  Flex,
  Switch,
  Table,
  Input,
} from "antd";
import {
  EditOutlined,
  HomeOutlined,
  PlusOutlined,
  ArrowLeftOutlined,
  TableOutlined,
  AppstoreOutlined,
  SearchOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router-dom";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import AddEditBenefitsNormModal from "./Dialog/AddEditBenefitsNorm";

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
  /** Employee % / total Employer % below the minimum limit. */
  belowMinEmployee: number;
  belowMinEmployer: number;
  /** Employee % / total Employer % above the ceiling limit, and the wage they apply to. */
  aboveCeilingEmployee: number;
  aboveCeilingEmployer: number;
  aboveCeilingBase: "CEILING" | "ACTUAL";
  effectiveFrom: string;
  /** Last day this version applies; empty while it is the latest version. */
  effectiveTo?: string | null;
  createdDateTime?: string;
  createdBy?: string;
  updatedDateTime?: string;
  updatedBy?: string;
}

const BASE_LABELS: Record<BenefitsNorm["aboveCeilingBase"], string> = {
  CEILING: "Ceiling amount",
  ACTUAL: "Actual wage",
};

const tierText = (employee?: number, employer?: number) =>
  `${employee ?? 0}% / ${employer ?? 0}%`;

const BenefitsNormsPage: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Benefits Norms");

  const { hasPermission } = usePermissions();
  const canCreate = hasPermission("PAYROLL_SETTINGS:CREATE");
  const canUpdate = hasPermission("PAYROLL_SETTINGS:UPDATE");

  const [modalOpen, setModalOpen] = useState(false);
  const [settingsList, setSettingsList] = useState<BenefitsNorm[]>([]);
  const [editingSetting, setEditingSetting] = useState<BenefitsNorm | null>(null);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [searchText, setSearchText] = useState("");

  const currentViewMode = isMobile ? "card" : viewMode;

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

  const handleSearch = () => {
    // Search is applied dynamically through filteredSettings
  };

  const handleReset = () => {
    setSearchText("");
    fetchCurrentSettings();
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

  const filteredSettings = settingsList.filter((item) => {
    if (!searchText.trim()) return true;
    return item.benefitName?.toLowerCase().includes(searchText.trim().toLowerCase());
  });

  const columns: ColumnsType<BenefitsNorm> = [
    {
      title: "Benefit Name",
      dataIndex: "benefitName",
      key: "benefitName",
      render: (text: string) => <strong>{text}</strong>,
    },
    {
      title: "Min. Limit",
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
      render: (val: number) => `${val}%`,
    },
    {
      title: "Employer Cont. (%)",
      dataIndex: "employerContribution",
      key: "employerContribution",
      render: (val: number) => `${val}%`,
    },
    {
      title: "Employer EPS (%)",
      dataIndex: "employerEPS",
      key: "employerEPS",
      render: (val: number) => `${val}%`,
    },
    {
      title: "EPF Admin (%)",
      dataIndex: "epfAdmin",
      key: "epfAdmin",
      render: (val: number) => `${val}%`,
    },
    {
      title: "EDLI (%)",
      dataIndex: "edli",
      key: "edli",
      render: (val: number) => `${val}%`,
    },
    {
      title: "EDLI Admin (%)",
      dataIndex: "edliAdmin",
      key: "edliAdmin",
      render: (val: number) => `${val}%`,
    },
    {
      title: "Below Min. (Emp / Empr)",
      key: "belowMin",
      render: (_, r) => tierText(r.belowMinEmployee, r.belowMinEmployer),
    },
    {
      title: "Above Ceiling (Emp / Empr)",
      key: "aboveCeiling",
      render: (_, r) => tierText(r.aboveCeilingEmployee, r.aboveCeilingEmployer),
    },
    {
      title: "Above Ceiling On",
      dataIndex: "aboveCeilingBase",
      key: "aboveCeilingBase",
      render: (val: BenefitsNorm["aboveCeilingBase"]) => BASE_LABELS[val] ?? "-",
    },
    {
      title: "Effective From",
      dataIndex: "effectiveFrom",
      key: "effectiveFrom",
      render: (val: string) => (val ? dayjs(val).format("DD MMM YYYY") : "-"),
    },
    {
      title: "Effective To",
      dataIndex: "effectiveTo",
      key: "effectiveTo",
      render: (val?: string | null) => (val ? dayjs(val).format("DD MMM YYYY") : "Current"),
    },
    {
      title: "Action",
      key: "action",
      render: (_, record) => (
        <Space>
          {canUpdate && (
            <Button type="link" onClick={() => handleEditClick(record)}>
              <EditOutlined />
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      {/* Header with Back Button, Breadcrumb, View Toggle and Add Button */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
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
                  Benefits Norms
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Master Setting",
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
              {canCreate && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    setEditingSetting(null);
                    setModalOpen(true);
                  }}
                >
                  Add Benefit Norm
                </Button>
              )}
            </Flex>
          </Flex>
        </Col>
      </Row>

      {/* Search Toolbar */}
      <Flex gap="small" style={{ marginBottom: 16 }}>
        <Input
          placeholder="Search by benefit name"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onPressEnter={handleSearch}
          allowClear
          style={{ height: "32px", flex: 1 }}
        />
        <Button
          type="primary"
          icon={<SearchOutlined />}
          onClick={handleSearch}
          style={{ height: "32px" }}
        >
          {!isMobile && "Apply"}
        </Button>
        <Button
          icon={<ReloadOutlined />}
          onClick={handleReset}
          style={{ height: "32px" }}
        >
          {!isMobile && "Reset"}
        </Button>
      </Flex>

      {/* Main Content */}
      {currentViewMode === "table" ? (
        <Table
          columns={columns}
          dataSource={filteredSettings}
          rowKey={(record: BenefitsNorm) => record.id?.toString() || record.benefitName}
          loading={loading}
          pagination={false}
          scroll={{ x: "max-content" }}
        />
      ) : (
        <Row gutter={[16, 16]}>
          {filteredSettings.length > 0 ? (
            filteredSettings.map((item) => (
              <Col xs={24} sm={12} md={12} lg={8} key={item.id || item.benefitName}>
                <Card
                  title={item.benefitName}
                  size={isMobile ? "default" : "small"}
                  extra={canUpdate ? (
                    <Button
                      type="text"
                      icon={<EditOutlined />}
                      onClick={() => handleEditClick(item)}
                    />
                  ) : null}
                >
                  <Flex vertical gap="small">
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Min Limit</span>
                      <span style={{ fontWeight: 500 }}>{item.minimumLimit}</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Ceiling Limit</span>
                      <span style={{ fontWeight: 500 }}>{item.ceilingLimit}</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Employee Cont.</span>
                      <span style={{ fontWeight: 500 }}>{item.employeeContribution}%</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Employer Cont.</span>
                      <span style={{ fontWeight: 500 }}>{item.employerContribution}%</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Employer EPS</span>
                      <span style={{ fontWeight: 500 }}>{item.employerEPS}%</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>EPF Admin</span>
                      <span style={{ fontWeight: 500 }}>{item.epfAdmin}%</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>EDLI</span>
                      <span style={{ fontWeight: 500 }}>{item.edli}%</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>EDLI Admin</span>
                      <span style={{ fontWeight: 500 }}>{item.edliAdmin}%</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Below Min. (Emp / Empr)</span>
                      <span style={{ fontWeight: 500 }}>{tierText(item.belowMinEmployee, item.belowMinEmployer)}</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Above Ceiling (Emp / Empr)</span>
                      <span style={{ fontWeight: 500 }}>{tierText(item.aboveCeilingEmployee, item.aboveCeilingEmployer)}</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Above Ceiling On</span>
                      <span style={{ fontWeight: 500 }}>{BASE_LABELS[item.aboveCeilingBase] ?? "-"}</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Effective From</span>
                      <span style={{ fontWeight: 500 }}>
                        {item.effectiveFrom ? dayjs(item.effectiveFrom).format("DD MMM YYYY") : "-"}
                      </span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Effective To</span>
                      <span style={{ fontWeight: 500 }}>
                        {item.effectiveTo ? dayjs(item.effectiveTo).format("DD MMM YYYY") : "Current"}
                      </span>
                    </Flex>
                    {item.updatedDateTime && (
                      <Flex justify="space-between">
                        <span style={{ color: "gray" }}>Last Updated</span>
                        <span>{new Date(item.updatedDateTime).toLocaleDateString()}</span>
                      </Flex>
                    )}
                  </Flex>
                </Card>
              </Col>
            ))
          ) : (
            <Col span={24}>
              <Empty
                description="No Benefits Norms Settings Found"
                style={{ margin: "40px 0" }}
              >
                {canCreate && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => {
                      setEditingSetting(null);
                      setModalOpen(true);
                    }}
                  >
                    Add Benefit Norm
                  </Button>
                )}
              </Empty>
            </Col>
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
