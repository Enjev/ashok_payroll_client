import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  Button,
  Tag,
  Card,
  Spin,
  Row,
  Col,
  Typography,
  Breadcrumb,
  Flex,
  Input,
  Space,
  Grid,
  Switch,
} from "antd";
import {
  EditOutlined,
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  TableOutlined,
  AppstoreOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import AddEditPermissionSetting, { PermissionSettingData } from "./Dialog/AddEditPermissionSetting";
import { usePageTitle } from "../../../hooks/usePageTitle";
import "./PermissionSettings.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const PermissionSettings: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Permission Settings");

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedSetting, setSelectedSetting] = useState<PermissionSettingData | null>(null);
  const [settings, setSettings] = useState<PermissionSettingData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async (
    page: number = 1,
    size: number = 10,
    search: string = ""
  ) => {
    setLoading(true);
    try {
      const response = await superAdmin.getPermissionSettings(search, page - 1, size);
      if (response?.status && response.data) {
        const resultData = response.data.content || [];
        setSettings(resultData);
        setPagination({
          current: (response.data.currentPage || 0) + 1,
          pageSize: response.data.pageSize || size,
          total: response.data.totalElements || 0,
        });
      } else {
        toastService.error(response?.errmessage || "Failed to fetch settings");
        setSettings([]);
        setPagination({ ...pagination, total: 0 });
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to fetch settings");
      setSettings([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    const trimmed = searchText.trim();
    if (!trimmed) {
      toastService.error("Enter at least one character");
      return;
    }
    fetchSettings(1, pagination.pageSize, trimmed);
  };

  const handleReset = () => {
    setSearchText("");
    fetchSettings(1, pagination.pageSize);
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchSettings(page, size, searchText.trim());
  };

  const handleAdd = () => {
    setSelectedSetting(null);
    setModalMode("add");
    setModalOpen(true);
  };

  const handleEdit = (record: PermissionSettingData) => {
    setSelectedSetting(record);
    setModalMode("edit");
    setModalOpen(true);
  };

  const handleModalSave = () => {
    fetchSettings(pagination.current, pagination.pageSize, searchText.trim());
  };

  const columns: ColumnsType<PermissionSettingData> = [
    {
      title: "Salary Category",
      dataIndex: "salaryCategoryName",
      key: "salaryCategoryName",
    },
    {
      title: "Allowed",
      dataIndex: "isPermissionAllowed",
      key: "isPermissionAllowed",
      render: (allowed: boolean) => (
        <Tag color={allowed ? "success" : "default"}>
          {allowed ? "Yes" : "No"}
        </Tag>
      ),
    },
    {
      title: "Total Hours",
      dataIndex: "totalHours",
      key: "totalHours",
      render: (hours: number) => hours || "-",
    },
    {
      title: "Slots",
      dataIndex: "slots",
      key: "slots",
      render: (slots: number) => slots || "-",
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (active: boolean) => (
        <Tag color={active ? "success" : "error"}>
          {active ? "Active" : "Inactive"}
        </Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
      render: (_, record) => (
        <Space>
          <Button type="link" onClick={() => handleEdit(record)}>
            <EditOutlined />
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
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
                                                  <Title level={3} style={{ margin: 0 }}>
                                    Permission Settings
                                  </Title>
                                  <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                                      { title: "Master Setting", onClick: () => navigate("/payrollsettings") },
                                      { title: "Permission Settings" },
                                    ]}
                                  />
                                </div>
                </Flex>
                <Flex gap="small" align="center" wrap="wrap">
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
                                  <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                                    Add Setting
                                  </Button>
                                </Flex>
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
                    Permission Settings
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: "4px" }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Master Setting", onClick: () => navigate("/payrollsettings") },
                      { title: "Permission Settings" },
                    ]}
                  />
                </div>
              </Flex>
              <Flex align="center" gap="middle">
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
                <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                  Add Setting
                </Button>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      <Flex gap="small" style={{ marginBottom: 16 }}>
        <Input
          placeholder="Search Category"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onPressEnter={handleSearch}
          allowClear
          style={{ height: '32px' }}
        />
        <Button
          type="primary"
          icon={<SearchOutlined />}
          onClick={handleSearch}
          style={{ height: '32px' }}
        >
          {!isMobile && "Apply"}
        </Button>
        <Button icon={<ReloadOutlined />} onClick={handleReset} style={{ height: '32px' }}>
          {!isMobile && "Reset"}
        </Button>
      </Flex>

      {loading ? (
        <div style={{ textAlign: "center", padding: "50px" }}>
          <Spin size="large" />
        </div>
      ) : currentViewMode === "table" ? (
        <Table
          rowKey="id"
          columns={columns}
          dataSource={settings}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            onChange: handleTableChange,
            onShowSizeChange: handleTableChange,
          }}
        />
      ) : (
        <Row gutter={[16, 16]}>
          {settings.map((item) => (
            <Col xs={24} sm={12} md={8} lg={6} key={item.id}>
              <Card
                title={item.salaryCategoryName}
                size={isMobile ? "default" : "small"}
                extra={
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    onClick={() => handleEdit(item)}
                  />
                }
              >
                <Flex vertical gap="small">
                  <Flex justify="space-between">
                    <span>Allowed</span>
                    <Tag color={item.isPermissionAllowed ? "success" : "default"}>
                      {item.isPermissionAllowed ? "Yes" : "No"}
                    </Tag>
                  </Flex>
                  {item.isPermissionAllowed && (
                    <>
                      <Flex justify="space-between">
                        <span>Total Hours</span>
                        <strong>{item.totalHours}</strong>
                      </Flex>
                      <Flex justify="space-between">
                        <span>Slots</span>
                        <strong>{item.slots}</strong>
                      </Flex>
                    </>
                  )}
                  <Flex justify="space-between">
                    <span>Status</span>
                    <Tag color={item.isActive ? "success" : "error"}>
                      {item.isActive ? "Active" : "Inactive"}
                    </Tag>
                  </Flex>
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>
      )}
      {/* M5 fix: single conditionally-mounted dialog instead of two always-mounted instances */}
      {modalOpen && (
        <AddEditPermissionSetting
          open={modalOpen}
          settingData={selectedSetting}
          mode={modalMode}
          onSave={handleModalSave}
          onCancel={() => setModalOpen(false)}
        />
      )}
    </div>
  );
};

export default PermissionSettings;
