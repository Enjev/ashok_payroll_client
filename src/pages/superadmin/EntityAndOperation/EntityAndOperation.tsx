import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  Button,
  Spin,
  Tag,
  Card,
  Row,
  Col,
  Switch,
  Typography,
  Breadcrumb,
  Flex,
  Input,
  Space,
  Grid,
  Popconfirm,
  Pagination,
} from "antd";
import {
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  TableOutlined,
  AppstoreOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  SettingOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import "./EntityAndOperation.css";
import AddEditEntityOperationModal from "./dialogs/AddEditEntityOperationModal";
import { usePermissions } from "../../../hooks/usePermission";
import { usePageTitle } from "../../../hooks/usePageTitle";

const { Title } = Typography;
const { useBreakpoint } = Grid;

export interface EntityOperation {
  entityId: number;
  entityName: string;
  status: number;
  operationId: number;
  operationName: string;
  entityOperationId: number;
  createdAt: string;
  createdBy: number;
  updatedAt: string;
  updatedBy: number;
}

interface RowType {
  entityId: number;
  entityName: string;
  status: number;
  operationId: number;
  operationName: string;
  entityOperationId: number;
  groupRowSpan?: number; // rowSpan count for merged cells
}

const EntityAndOperation: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const { hasPermission, checkUrlAccess, isLoading } = usePermissions();
  usePageTitle("Entity and Operation");

  const isMobile = !screens.md; // Mobile when screen is smaller than md (768px)

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add">("add");
  const [selectedEntityOperation, setSelectedEntityOperation] = useState<EntityOperation | null>(null);
  const [entityOperationData, setEntityOperationData] = useState<EntityOperation[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");

  const [rows, setRows] = useState<RowType[]>([]);

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  useEffect(() => {
    if (hasPermission("WEBSITE_SETTINGS:VIEW_ALL")) { fetchEntityOperations(); }
  }, [hasPermission]);

  // Fetch entity and operation data from API with pagination
  const fetchEntityOperations = async (page: number = 1, size: number = 10, search: string = "") => {
    setLoading(true);
    if (!hasPermission('WEBSITE_SETTINGS:VIEW_ALL')) {
      toastService.error('You do not have permission to view entity operations');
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
          search: {
            searchTerm: search,
          },
        }),
      };

      const response = await superAdmin.getAllEntityOperations(request);

      if (response.status && response.data) {
        const entities = response.data.result || [];

        setEntityOperationData(entities);
        setRows(transformData(entities));

        setPagination({
          current: response.data.pageData?.pageNumber || page,
          pageSize: size,
          total: response.data.pageData?.total || 0,
        });
      } else {
        toastService.error(response.errmessage || "Failed to fetch entity and operations");
      }
    } catch (error: any) {
      toastService.error(error || "Failed to fetch entity and operations");
      console.error("Error fetching entity and operations:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchClick = () => {
    const trimmed = searchText.trim();
    if (!trimmed) {
      toastService.error("Enter at least one character");
      return;
    }
    fetchEntityOperations(1, pagination.pageSize, trimmed);
  };

  const handleResetClick = () => {
    setSearchText("");
    fetchEntityOperations(1, pagination.pageSize, "");
  };

  // Handle pagination change
  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchEntityOperations(page, size, searchText.trim());
  };

  const transformData = (data: EntityOperation[]): RowType[] => {
    const rows: RowType[] = [];

    // Group by entityId
    const entityMap = new Map<number, any[]>();

    data.forEach((item) => {
      if (!entityMap.has(item.entityId)) {
        entityMap.set(item.entityId, []);
      }
      entityMap.get(item.entityId)!.push(item);
    });

    // Build rows with rowSpan logic
    entityMap.forEach((operations, entityId) => {
      const entityName = operations[0].entityName || "Unknown Entity";
      const status = operations[0].status;

      operations.forEach((op, index) => {
        rows.push({
          entityId: entityId,
          entityName: entityName,
          status: status,
          operationId: op.operationId,
          operationName: op.operationName || "-",
          entityOperationId: op.entityOperationId,
          groupRowSpan: index === 0 ? operations.length : 0,
        });
      });
    });

    return rows;
  };

  const handleAdd = () => {
    setModalMode("add");
    setSelectedEntityOperation(null);
    setModalOpen(true);
  };

  const handleDelete = async (entityOperationId: number) => {
    try {
      const deleteId = { entityOperationId };
      const response = await superAdmin.deleteEntityOperation(deleteId);
      if (response?.status) {
        toastService.success(response.message || "Deleted successfully");
        fetchEntityOperations(pagination.current, pagination.pageSize, searchText.trim());
      } else {
        toastService.error(response?.message || "Failed to delete entity-operation");
      }
    } catch (err: any) {
      toastService.error(err?.toString() || "Failed to delete entity-operation");
      console.error("Delete error:", err);
    }
  };

  const handleModalSave = () => {
    fetchEntityOperations(pagination.current, pagination.pageSize, searchText.trim());
  };

  const handleModalCancel = () => {
    setModalOpen(false);
    setSelectedEntityOperation(null);
  };

  // Define columns for Ant Design Table
  const columns: ColumnsType<RowType> = [
    {
      title: "Entity Name",
      dataIndex: "entityName",
      render: (value, row) => {
        const obj: any = { children: row.entityName, props: {} };
        if (row.groupRowSpan) obj.props.rowSpan = row.groupRowSpan;
        else obj.props.rowSpan = 0;
        return obj;
      },
    },
    {
      title: "Operation Name",
      dataIndex: "operationName",
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (value: number) => (
        <Tag color={value === 1 ? "success" : "error"}>
          {value === 1 ? "Active" : "Inactive"}
        </Tag>
      ),
    },
    {
      title: "Action",
      dataIndex: "entityOperationId",
      width: 100,
      render: (_, row) => (
        <Popconfirm
          title="Delete Entity Operation"
          description="Are you sure you want to delete this operation?"
          onConfirm={() => handleDelete(row.entityOperationId)}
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
                  Entity and Operation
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
                      title: "Entity and Operation",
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
                  Add Entity & Operation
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

      {/* Content Section */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "50px" }}>
          <Spin size="large" />
        </div>
      ) : currentViewMode === "table" ? (
        <Table<RowType>
          rowKey={(record) => `${record.entityOperationId}`}
          columns={columns}
          dataSource={rows}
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
            {entityOperationData.map((entityOperation) => (
              <Col xs={24} sm={12} md={8} lg={6} key={entityOperation.entityOperationId}>
                <Card
                  title={entityOperation.entityName}
                  size={isMobile ? "default" : "small"}
                  extra={
                    <Popconfirm
                      title="Delete Entity Operation"
                      description="Are you sure you want to delete this operation?"
                      onConfirm={() => handleDelete(entityOperation.entityOperationId)}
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
                  }
                >
                  <Flex vertical gap="small">
                    <Flex justify="space-between" align="center">
                      <span>Operation</span>
                      <Typography.Text strong>{entityOperation.operationName || "-"}</Typography.Text>
                    </Flex>
                    <Flex justify="space-between" align="center">
                      <span>Status</span>
                      <Tag color={entityOperation.status === 1 ? "success" : "error"}>
                        {entityOperation.status === 1 ? "Active" : "Inactive"}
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

      {/* entityOperation Modal */}
      <AddEditEntityOperationModal
        open={modalOpen && hasPermission('WEBSITE_SETTINGS:CREATE')}
        onCancel={handleModalCancel}
        onSave={handleModalSave}
        entityOperationData={selectedEntityOperation}
        mode={modalMode}
      />
    </div>
  );
};

export default EntityAndOperation;
