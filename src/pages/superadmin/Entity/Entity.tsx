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
  DeleteOutlined,
  PlusOutlined,
  TableOutlined,
  AppstoreOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  SettingOutlined,
  SearchOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import "./Entity.css";
import AddEditEntityModal from "./dialogs/AddEditEntityModal";
import { usePermissions } from "../../../hooks/usePermission";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const Entity: React.FC = () => {

  const navigate = useNavigate();
  const screens = useBreakpoint();
  const { hasPermission, checkUrlAccess, isLoading } = usePermissions();
  const isMobile = !screens.md; // Mobile when screen is smaller than md (768px)

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedEntity, setSelectedEntity] = useState<EntityData | null>(null);
  const [entitiesData, setEntitiesData] = useState<EntityData[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [searchText, setSearchText] = useState("");

  // Force card view on mobile
  const currentViewMode = isMobile ? "card" : viewMode;

  // Entity data interface
  interface EntityData {
    entityId: number; // Changed from id to entityId to match backend
    entityCode: string; // Add entityCode
    entityName: string;
    status: any;
    createdAt?: string;
    updatedAt?: string;
  }

  useEffect(() => {
    if (hasPermission("WEBSITE_SETTINGS:VIEW_ALL")) { fetchEntities(); }
  }, [hasPermission]);

  // Fetch entities data from API with pagination
  const fetchEntities = async (
    page: number = 1,
    size: number = 10,
    search: string = searchText
  ) => {
    setLoading(true);
    if (!hasPermission("WEBSITE_SETTINGS:VIEW_ALL")) {
      toastService.error("You do not have permission to view entities");
      setLoading(false);
      return;
    }
    try {
      const response = await superAdmin.searchEntities(search, page - 1, size);

      if (response && response.status === "success" && response.data) {
        const resultData = response.data.content || [];
        const total = response.data.totalElements || 0;
        const currentPage = (response.data.currentPage || 0) + 1;
        const pageSize = response.data.pageSize || size;

        // Map backend fields to frontend EntityData interface
        const mappedEntities: EntityData[] = resultData.map((apiEntity: any) => ({
          entityId: apiEntity.entityId,
          entityCode: apiEntity.entityCode,
          entityName: apiEntity.entityName,
          status: apiEntity.isActive ? 1 : 0,
        }));

        setEntitiesData(mappedEntities);
        setPagination({
          current: currentPage,
          pageSize: pageSize,
          total: total,
        });
      } else {
        toastService.error(response?.message || "Failed to fetch entities");
        setEntitiesData([]);
        setPagination(prev => ({ ...prev, total: 0 }));
      }
    } catch (error: any) {
      toastService.error(error?.message || error || "Failed to fetch entities");
      setEntitiesData([]);
      console.error("Error fetching entities:", error);
    } finally {
      setLoading(false);
    }
  };

  // Handle pagination change
  const handleTableChange = (page: number, pageSize?: number) => {
    fetchEntities(page, pageSize || pagination.pageSize, searchText.trim());
  };

  const handleSearchClick = () => {
    fetchEntities(1, pagination.pageSize, searchText.trim());
  };

  const handleResetClick = () => {
    setSearchText("");
    fetchEntities(1, pagination.pageSize, "");
  };

  const handleAdd = () => {
    setModalMode("add");
    setSelectedEntity(null);
    setModalOpen(true);
  };

  const handleEdit = (entityId: number) => {
    const entity = entitiesData.find((e) => e.entityId === entityId);
    if (entity) {
      setModalMode("edit");
      setSelectedEntity(entity);
      setModalOpen(true);
    }
  };

  const handleDelete = async (entityId: number) => {
    try {
      const response = await superAdmin.deleteEntity(entityId);

      if (response.status) {
        toastService.success(response.message || "Entity deleted successfully");
        fetchEntities(pagination.current, pagination.pageSize);
      } else {
        toastService.error(response.errmessage || "Failed to delete entity");
      }
    } catch (error: any) {
      toastService.error("Failed to delete entity");
    }
  };

  const handleModalSave = () => {
    // Refresh the entities data after save, maintaining current pagination
    fetchEntities(pagination.current, pagination.pageSize);
  };

  const handleModalCancel = () => {
    setModalOpen(false);
    setSelectedEntity(null);
  };

  // Define columns for Ant Design Table
  const columns: ColumnsType<EntityData> = [
    {
      title: "Entity Name",
      dataIndex: "entityName",
      key: "entityName",
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status: any) => {
        // Handle different possible status values
        const isActive = status === 1 || status === "1" || status === "A" || status === "Y" || status === "Active" || status === true;
        return (
          <Tag color={isActive ? "success" : "error"}>
            {isActive ? "Active" : "Inactive"}
          </Tag>
        );
      },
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
              onClick={() => handleEdit(Number(record.entityId))}
              title="Edit Entity"
            />
          )}
          <Popconfirm
            title="Are you sure you want to delete this entity?"
            onConfirm={() => handleDelete(Number(record.entityId))}
            okText="Yes"
            cancelText="No"
            placement="left"
          >
            {hasPermission('WEBSITE_SETTINGS:DELETE') && (
              <Button
                type="text"
                icon={<DeleteOutlined />}
                title="Delete Entity"
                danger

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
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: "24px" }}>
        <Col xs={24}>
          {isMobile ? (
            // Mobile Header Layout
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center">
                <span
                  style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: 500, color: "#000" }}
                  onClick={() => navigate("/superadmin/website-settings")}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                {hasPermission('WEBSITE_SETTINGS:CREATE') && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={handleAdd}
                    size="small"
                  >
                    Add Entity
                  </Button>
                )}
              </Flex>

              <div style={{ textAlign: "center" }}>
                <Title level={3} style={{ margin: 0 }}>
                  Entities
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px", justifyContent: "center" }}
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
                      title: "Entities",
                    },
                  ]}
                />
              </div>
            </Flex>
          ) : (
            // Desktop Header Layout
            <Flex
              justify="space-between"
              align="center"
              wrap="wrap"
              gap="middle"
            >
              <Flex align="center" gap="large">
                <span
                  style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: 500, color: "#000" }}
                  onClick={() => navigate("/superadmin/website-settings")}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={2} style={{ margin: 0 }}>
                    Entities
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
                        title: "Entities",
                      },
                    ]}
                  />
                </div>
              </Flex>

              <Flex gap="middle" align="center" wrap="wrap">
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
                {hasPermission('WEBSITE_SETTINGS:CREATE') && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={handleAdd}
                  >
                    Add New Entity
                  </Button>
                )}
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      <Flex gap="small" style={{ marginBottom: 16 }}>
        {hasPermission("WEBSITE_SETTINGS:VIEW_ALL") && (
          <>
            <Input
              placeholder="Search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={handleSearchClick}
              allowClear
            />
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={handleSearchClick}
            >
              {!isMobile && "Apply"}
            </Button>
            <Button icon={<ReloadOutlined />} onClick={handleResetClick}>
              {!isMobile && "Reset"}
            </Button>
          </>
        )}
      </Flex>

      {/* Content Section */}
      <div>
        {loading ? (
          <div style={{ textAlign: "center", padding: "50px" }}>
            <Spin size="large" />
          </div>
        ) : currentViewMode === "table" ? (
          /* Ant Design Table View - Desktop Only */
          <Table
            columns={columns}
            dataSource={entitiesData}
            rowKey="entityId"
            pagination={{
              current: pagination.current,
              pageSize: pagination.pageSize,
              total: pagination.total,
              showSizeChanger: true,
              showQuickJumper: false,
              showTotal: (total, range) =>
                `${range[0]}-${range[1]} of ${total} entities`,
              onChange: handleTableChange,
              onShowSizeChange: handleTableChange,
            }}
            size="middle"
            scroll={{ x: "max-content" }}
          />
        ) : (
          /* Ant Design Card View - Mobile & Desktop */
          <>
            <Row gutter={[16, 16]}>
              {entitiesData.map((entity) => (
                <Col xs={24} sm={12} md={8} lg={6} xl={4} key={entity.entityId}>
                  <Card
                    title={entity.entityName}
                    size={isMobile ? "default" : "small"}
                    extra={
                      <Space>
                        {hasPermission('WEBSITE_SETTINGS:UPDATE') && (
                          <Button
                            type="text"
                            icon={<EditOutlined />}
                            onClick={() => handleEdit(Number(entity.entityId))}
                            title="Edit Entity"
                            size={isMobile ? "small" : "middle"}
                          />
                        )}
                        <Popconfirm
                          title="Are you sure you want to delete this entity?"
                          onConfirm={() => handleDelete(Number(entity.entityId))}
                          okText="Yes"
                          cancelText="No"
                          placement="left"
                        >
                          {hasPermission('WEBSITE_SETTINGS:DELETE') && (
                            <Button
                              type="text"
                              icon={<DeleteOutlined />}
                              onClick={(e) => e.stopPropagation()}
                              title="Delete Entity"
                              danger
                              size={isMobile ? "small" : "middle"}
                            />
                          )}
                        </Popconfirm>
                      </Space>
                    }
                    style={{ height: "100%" }}
                  >
                    <Flex vertical gap="small">
                      <div>
                        <strong>Status:</strong>{" "}
                        <Tag
                          color={(entity.status === 1 || entity.status === "1" || entity.status === "A" || entity.status === "Y" || entity.status === "Active" || entity.status === true) ? "success" : "error"}
                          style={{
                            fontSize: isMobile ? "12px" : "11px",
                            padding: isMobile ? "4px 8px" : "2px 6px",
                          }}
                        >
                          {(entity.status === 1 || entity.status === "1" || entity.status === "A" || entity.status === "Y" || entity.status === "Active" || entity.status === true) ? "Active" : "Inactive"}
                        </Tag>
                      </div>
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
                showTotal={(total, range) =>
                  isMobile
                    ? `${range[0]}-${range[1]} of ${total}`
                    : `${range[0]}-${range[1]} of ${total} entities`
                }
                onChange={handleTableChange}
                onShowSizeChange={handleTableChange}
                size={isMobile ? "small" : "default"}
              />
            </Flex>
          </>
        )}
      </div>

      {/* Entity Modal */}
      <AddEditEntityModal
        open={modalOpen && hasPermission('WEBSITE_SETTINGS:CREATE') && hasPermission('WEBSITE_SETTINGS:UPDATE')}
        onCancel={handleModalCancel}
        onSave={handleModalSave}
        entityData={selectedEntity}
        mode={modalMode}
      />
    </div>
  );
};

export default Entity;
