import React, { useState, useEffect } from "react";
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
  SearchOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import AddEditEntityModal from "../dialogs/AddEditEntityModal";
import { usePermissions } from "../../../../hooks/usePermission";

const { useBreakpoint } = Grid;

export interface EntityData {
  entityId: number;
  entityCode: string;
  entityName: string;
  status: any;
  createdAt?: string;
  updatedAt?: string;
}

interface EntitiesPanelProps {
  onDataLoaded?: (total: number) => void;
}

const EntitiesPanel: React.FC<EntitiesPanelProps> = ({ onDataLoaded }) => {
  const screens = useBreakpoint();
  const { hasPermission } = usePermissions();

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

  const isEntityActive = (status: any) =>
    status === 1 || status === "1" || status === "A" || status === "Y" || status === "Active" || status === true;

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
      onDataLoaded?.(0);
      return;
    }
    try {
      const response = await superAdmin.searchEntities(search, page - 1, size);

      if (response && response.status === "success" && response.data) {
        const resultData = response.data.content || [];
        const total = response.data.totalElements || 0;
        const currentPage = (response.data.currentPage || 0) + 1;
        const pageSize = response.data.pageSize || size;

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
        onDataLoaded?.(total);
      } else {
        toastService.error(response?.message || "Failed to fetch entities");
        setEntitiesData([]);
        setPagination(prev => ({ ...prev, total: 0 }));
        onDataLoaded?.(0);
      }
    } catch (error: any) {
      toastService.error(error?.message || error || "Failed to fetch entities");
      setEntitiesData([]);
      onDataLoaded?.(0);
      console.error("Error fetching entities:", error);
    } finally {
      setLoading(false);
    }
  };

  // Handle pagination change
  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchEntities(page, size, searchText.trim());
  };

  const handleSearchClick = () => {
    const trimmed = searchText.trim();
    if (!trimmed) {
      toastService.error("Enter at least one character");
      return;
    }
    fetchEntities(1, pagination.pageSize, trimmed);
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
        fetchEntities(pagination.current, pagination.pageSize, searchText.trim());
      } else {
        toastService.error(response.errmessage || "Failed to delete entity");
      }
    } catch (error: any) {
      toastService.error("Failed to delete entity");
    }
  };

  const handleModalSave = () => {
    fetchEntities(pagination.current, pagination.pageSize, searchText.trim());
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
        const active = isEntityActive(status);
        return (
          <Tag color={active ? "success" : "error"}>
            {active ? "Active" : "Inactive"}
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
                danger
              />
            )}
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      {/* Toolbar section */}
      <Flex justify="flex-end" align="center" gap="middle" style={{ marginBottom: 16 }}>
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
            Add Entity
          </Button>
        )}
      </Flex>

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
        <Table
          columns={columns}
          dataSource={entitiesData}
          rowKey="entityId"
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
            {entitiesData.map((entity) => (
              <Col xs={24} sm={12} md={8} lg={6} key={entity.entityId}>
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
                            danger
                          />
                        )}
                      </Popconfirm>
                    </Space>
                  }
                >
                  <Flex vertical gap="small">
                    <Flex justify="space-between" align="center">
                      <span>Status</span>
                      <Tag color={isEntityActive(entity.status) ? "success" : "error"}>
                        {isEntityActive(entity.status) ? "Active" : "Inactive"}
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

export default EntitiesPanel;
