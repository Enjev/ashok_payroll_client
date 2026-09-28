import React, { useState, useEffect } from "react";
import {
  Table,
  Button,
  Input,
  Tag,
  Typography,
  Space,
  Grid,
  Row,
  Col,
  Flex,
  Breadcrumb,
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
import { useNavigate } from "react-router-dom";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import AddEditSalaryCalculation, {
  SalaryCalculationData,
} from "./Dialog/AddEditSalaryCalculation";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Spin, Card, Switch } from "antd";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const SalaryCalculationSettings: React.FC = () => {
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const navigate = useNavigate();
  usePageTitle("Salary Calculation Settings");

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<SalaryCalculationData[]>([]);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchText, setSearchText] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const currentViewMode = isMobile ? "card" : viewMode;

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedSetting, setSelectedSetting] =
    useState<SalaryCalculationData | null>(null);

  const fetchData = async (page = 1, size = 10, search = "") => {
    setLoading(true);
    try {
      const response = await superAdmin.getSalaryCalculationSettings(
        search,
        page - 1,
        size,
      );
      if (response && response.data && response.data.content) {
        setData(response.data.content);
        setTotal(response.data.totalElements || 0);
      } else {
        setData([]);
        setTotal(0);
      }
    } catch (error: any) {
      toastService.error(
        error?.message ||
          error ||
          "Failed to fetch salary calculation settings",
      );
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(currentPage, pageSize, searchText);
  }, [currentPage, pageSize, searchText]);

  const handleSearch = () => {
    setCurrentPage(1);
    fetchData(1, pageSize, searchText);
  };

  const handleReset = () => {
    setSearchText("");
    setCurrentPage(1);
    fetchData(1, pageSize, "");
  };

  const handleTableChange = (pagination: any) => {
    setCurrentPage(pagination.current);
    setPageSize(pagination.pageSize);
  };

  const handleAdd = () => {
    setModalMode("add");
    setSelectedSetting(null);
    setModalOpen(true);
  };

  const handleEdit = (record: SalaryCalculationData) => {
    setModalMode("edit");
    setSelectedSetting(record);
    setModalOpen(true);
  };

  const handleModalSuccess = () => {
    setModalOpen(false);
    fetchData(currentPage, pageSize, searchText);
  };

  const formatCalculationType = (type: string | undefined) => {
    if (!type) return "N/A";
    switch (type) {
      case "ACTUAL_MONTH_DAYS":
        return "Actual Month Days";
      case "FIXED_30_DAYS":
        return "Fixed 30 Days";
      case "FIXED_26_DAYS":
        return "Fixed 26 Days";
      case "7_DAYS":
        return "7 Days";
      case "6_DAYS":
        return "6 Days";
      case "5_DAYS":
        return "5 Days";
      default:
        return type.replace(/_/g, " ");
    }
  };

  const columns: ColumnsType<SalaryCalculationData> = [
    {
      title: "Salary Category",
      dataIndex: ["salaryCategory", "categoryName"],
      key: "salaryCategoryName",
      render: (text) => <strong>{text || "N/A"}</strong>,
    },
    {
      title: "Salary Type",
      dataIndex: "salaryType",
      key: "salaryType",
      render: (text) => (
        <Tag
          color={
            text === "MONTHLY"
              ? "blue"
              : text === "WEEKLY"
                ? "purple"
                : "orange"
          }
        >
          {text}
        </Tag>
      ),
    },
    {
      title: "Calculation Type",
      dataIndex: "calculationType",
      key: "calculationType",
      render: (text) => formatCalculationType(text),
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (isActive: boolean) => (
        <Tag color={isActive ? "success" : "error"}>
          {isActive ? "Active" : "Inactive"}
        </Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 100,
      render: (_, record) => (
        <Space size="middle">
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
                      Calculation Settings
                    </Title>
                    <Breadcrumb
                      style={{ marginTop: 4 }}
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        {
                          title: "Master Setting",
                          onClick: () => navigate("/payrollsettings"),
                        },
                        { title: "Calculation Settings" },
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
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={handleAdd}
                    size="small"
                  >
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
                    Calculation Settings
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: "4px" }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      {
                        title: "Master Setting",
                        onClick: () => navigate("/payrollsettings"),
                      },
                      { title: "Calculation Settings" },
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
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={handleAdd}
                >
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
          style={{ height: "32px" }}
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

      {loading ? (
        <div style={{ textAlign: "center", padding: "50px" }}>
          <Spin size="large" />
        </div>
      ) : currentViewMode === "table" ? (
        <Table
          columns={columns}
          dataSource={data}
          rowKey="id"
          pagination={{
            current: currentPage,
            pageSize: pageSize,
            total: total,
            showSizeChanger: true,
            showTotal: (total) => `Total ${total} items`,
          }}
          onChange={handleTableChange}
          scroll={{ x: 800 }}
        />
      ) : (
        <Row gutter={[16, 16]}>
          {data.map((setting) => (
            <Col xs={24} sm={12} md={8} lg={6} key={setting.id}>
              <Card
                hoverable
                actions={[
                  <EditOutlined
                    key="edit"
                    onClick={() => handleEdit(setting)}
                  />,
                ]}
              >
                <Card.Meta
                  title={setting.salaryCategory?.categoryName || "Unknown"}
                  description={
                    <Space
                      direction="vertical"
                      size="small"
                      style={{ width: "100%" }}
                    >
                      <div>
                        <strong>Salary Type:</strong>{" "}
                        {setting.salaryType || "-"}
                      </div>
                      <div>
                        <strong>Calculation:</strong>{" "}
                        {formatCalculationType(setting.calculationType) || "-"}
                      </div>
                      <div>
                        <Tag color={setting.isActive ? "success" : "error"}>
                          {setting.isActive ? "Active" : "Inactive"}
                        </Tag>
                      </div>
                    </Space>
                  }
                />
              </Card>
            </Col>
          ))}
          {data.length === 0 && (
            <Col
              span={24}
              style={{ textAlign: "center", padding: "40px", color: "#999" }}
            >
              No data available
            </Col>
          )}
        </Row>
      )}
      {modalOpen && (
        <AddEditSalaryCalculation
          open={modalOpen}
          onCancel={() => setModalOpen(false)}
          onSuccess={handleModalSuccess}
          mode={modalMode}
          settingData={selectedSetting}
        />
      )}
    </div>
  );
};

export default SalaryCalculationSettings;
