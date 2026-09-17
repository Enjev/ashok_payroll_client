import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  Button,
  Tag,
  Switch,
  Space,
  Card,
  Spin,
  Row,
  Col,
  Typography,
  Breadcrumb,
  Flex,
  Grid,
  Pagination,
  Popconfirm,
  Input,
} from "antd";
import {
  EditOutlined,
  PlusOutlined,
  TableOutlined,
  AppstoreOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  SettingOutlined,
  DeleteOutlined,
  SearchOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import "./Operation.css";
import AddEditOperationModal from "./dialogs/AddEditOperationModal";
import { usePermissions } from "../../../hooks/usePermission";
import { usePageTitle } from "../../../hooks/usePageTitle";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const Operation: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const { hasPermission, checkUrlAccess, isLoading } = usePermissions();
  usePageTitle("Operations");

  const isMobile = !screens.md;
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedOperation, setSelectedOperation] = useState<OperationData | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [operationsData, setOperationsData] = useState<OperationData[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [searchText, setSearchText] = useState("");

  // Force card view on mobile
  const currentViewMode = isMobile ? "card" : viewMode;

  interface OperationData {
    operationId?: number;
    operationName: string;
    status: 0 | 1; // 0 = Inactive, 1 = Active
  }

  // Helper functions for status conversion
  const getStatusText = (status: 0 | 1): string => {
    return status === 1 ? "Active" : "Inactive";
  };

  const getStatusColor = (status: 0 | 1): string => {
    return status === 1 ? "success" : "error";
  };

  useEffect(() => {
    if (hasPermission("WEBSITE_SETTINGS:VIEW_ALL")) { fetchOperations(); }
  }, [hasPermission]);

  // Fetch operations
  const fetchOperations = async (
    page: number = 1,
    size: number = 10,
    search: string = ""
  ) => {
    setLoading(true);
    if (!hasPermission('WEBSITE_SETTINGS:VIEW_ALL')) {
      toastService.error('You do not have permission to view operations');
      setLoading(false);
      return;
    }

    try {
      const request = {
        gridProperties: {
          pageNumber: page,
          pageSize: size,
        },
        ...(search && {
          search: { searchTerm: search },
        }),
      };

      const response = await superAdmin.getAllOperation(request);

      if (response && response.status && response.data) {
        setOperationsData(response.data.result || []);
        setPagination({
          current: response.data.pageData?.pageNumber || page,
          pageSize: size,
          total: response.data.pageData?.total || 0,
        });
      } else {
        toastService.error(response?.errmessage || "Failed to fetch operations - Invalid response");
        setOperationsData([]);
      }
    } catch (error: any) {
      console.error("Error fetching operations:", error);

      if (error.code === 'ECONNREFUSED' || error.message?.includes('Network Error')) {
        toastService.error("Cannot connect to server. Please check if the API server is running on localhost:8080");
      } else if (error.response?.status === 404) {
        toastService.error("API endpoint not found. Please check the endpoint URL");
      } else if (error.response?.status === 500) {
        toastService.error("Server error. Please try again later");
      } else {
        toastService.error(error?.message || error || "Failed to fetch operations");
      }

      setOperationsData([]);
      setPagination({
        current: 1,
        pageSize: 10,
        total: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  // Pagination
  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchOperations(page, size, searchText.trim());
  };

  const handleSearchClick = () => {
    const trimmed = searchText.trim();
    if (!trimmed) {
      toastService.error("Enter at least one character");
      return;
    }
    fetchOperations(1, pagination.pageSize, trimmed);
  };

  const handleResetClick = () => {
    setSearchText("");
    fetchOperations(1, pagination.pageSize, "");
  };

  const handleAdd = () => {
    setModalMode("add");
    setSelectedOperation(null);
    setModalOpen(true);
  };

  const handleEdit = (operation: OperationData) => {
    setModalMode("edit");
    setSelectedOperation(operation);
    setModalOpen(true);
  };

  const handleModalSave = () => {
    fetchOperations(pagination.current, pagination.pageSize, searchText.trim());
  };

  const handleModalCancel = () => {
    setModalOpen(false);
    setSelectedOperation(null);
  };

  // Delete Operation
  const handleDelete = async (operationId: number) => {
    try {
      const response = await superAdmin.deleteOperation(operationId);

      if (response.status) {
        toastService.success("Operation deleted successfully");
        fetchOperations(pagination.current, pagination.pageSize, searchText.trim());
      } else {
        toastService.error(response.errmessage || "Failed to delete operation");
      }
    } catch (error: any) {
      toastService.error("Failed to delete operation");
      console.error("Error deleting operation:", error);
    }
  };

  const columns: ColumnsType<OperationData> = [
    {
      title: "Operation Name",
      dataIndex: "operationName",
      key: "operationName",
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status: 0 | 1) => (
        <Tag color={getStatusColor(status)}>
          {getStatusText(status)}
        </Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 100,
      render: (_, record) => (
        <Space>
          {hasPermission('WEBSITE_SETTINGS:UPDATE') && (
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            />
          )}
          <Popconfirm
            title="Delete Operation"
            description="Are you sure you want to delete this operation?"
            onConfirm={() => handleDelete(record.operationId || 0)}
            okText="Yes"
            cancelText="No"
            placement="left"
          >
            {hasPermission('WEBSITE_SETTINGS:DELETE') && (
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
              />
            )}
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      {/* Header Section */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
            <Flex align="center" gap="large">
              <span
                onClick={() => navigate("/superadmin/website-settings")}
                style={{
                  cursor: "pointer",
                  color: "black",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "16px",
                  fontWeight: 500,
                }}
              >
                <ArrowLeftOutlined /> Back
              </span>
              <div>
                <Title level={2} style={{ margin: 0 }}>
                  Operations
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    {
                      title: <HomeOutlined />,
                      onClick: () => navigate("/"),
                    },
                    {
                      title: (
                        <>
                          <SettingOutlined />
                          <span>Settings</span>
                        </>
                      ),
                      onClick: () => navigate("/superadmin/website-settings"),
                    },
                    {
                      title: "Operations",
                    },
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
              {hasPermission('WEBSITE_SETTINGS:CREATE') && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={handleAdd}
                >
                  Add Operation
                </Button>
              )}
            </Flex>
          </Flex>
        </Col>
      </Row>

      {/* Search bar section */}
      {hasPermission("WEBSITE_SETTINGS:VIEW_ALL") && (
        <Flex gap="small" style={{ marginBottom: 16 }}>
          <Input
            placeholder="Search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onPressEnter={handleSearchClick}
            allowClear
            style={{ height: "32px" }}
          />
          <Button
            type="primary"
            icon={<SearchOutlined />}
            onClick={handleSearchClick}
            style={{ height: "32px" }}
          >
            {!isMobile && "Apply"}
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={handleResetClick}
            style={{ height: "32px" }}
          >
            {!isMobile && "Reset"}
          </Button>
        </Flex>
      )}

      {/* Content */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "50px" }}>
          <Spin size="large" />
        </div>
      ) : currentViewMode === "table" ? (
        <Table<OperationData>
          rowKey={(record) => `${record.operationId}`}
          columns={columns}
          dataSource={operationsData}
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
        <>
          <Row gutter={[16, 16]}>
            {operationsData.map((operation, index) => (
              <Col xs={24} sm={12} md={8} lg={6} key={operation.operationId || index}>
                <Card
                  title={operation.operationName}
                  size={isMobile ? "default" : "small"}
                  extra={
                    <Space>
                      {hasPermission('WEBSITE_SETTINGS:UPDATE') && (
                        <Button
                          type="text"
                          icon={<EditOutlined />}
                          onClick={() => handleEdit(operation)}
                        />
                      )}
                      <Popconfirm
                        title="Delete Operation"
                        description="Are you sure you want to delete this operation?"
                        onConfirm={() => handleDelete(operation.operationId || 0)}
                        okText="Yes"
                        cancelText="No"
                        placement="left"
                      >
                        {hasPermission('WEBSITE_SETTINGS:DELETE') && (
                          <Button
                            type="text"
                            danger
                            icon={<DeleteOutlined />}
                          />
                        )}
                      </Popconfirm>
                    </Space>
                  }
                >
                  <Flex vertical gap="small">
                    <Flex justify="space-between" align="center">
                      <span>Status</span>
                      <Tag color={getStatusColor(operation.status)}>
                        {getStatusText(operation.status)}
                      </Tag>
                    </Flex>
                  </Flex>
                </Card>
              </Col>
            ))}
          </Row>

          {/* Pagination for Card View */}
          <Flex justify="center" style={{ marginTop: "24px" }}>
            <Pagination
              current={pagination.current}
              pageSize={pagination.pageSize}
              total={pagination.total}
              showSizeChanger={!isMobile}
              onChange={handleTableChange}
              onShowSizeChange={handleTableChange}
              size={isMobile ? "small" : "default"}
            />
          </Flex>
        </>
      )}

      {/* Operation Modal */}
      <AddEditOperationModal
        open={modalOpen && hasPermission('WEBSITE_SETTINGS:CREATE') && hasPermission('WEBSITE_SETTINGS:UPDATE')}
        onCancel={handleModalCancel}
        onSave={handleModalSave}
        operationData={selectedOperation}
        mode={modalMode}
      />
    </div>
  );
};

export default Operation;
