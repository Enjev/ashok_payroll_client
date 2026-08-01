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
      }
      else {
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
    fetchEntityOperations(1, pagination.pageSize, searchText.trim());
  };

  const handleResetClick = () => {
    setSearchText("");
    fetchEntityOperations(1, pagination.pageSize, "");
  };

  // Handle pagination change
  const handleTableChange = (page: number, pageSize?: number) => {
    fetchEntityOperations(page, pageSize || pagination.pageSize, searchText.trim());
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
        fetchEntityOperations();
      } else {
        toastService.error(response?.message || "Failed to delete entity-operation");
      }
    } catch (err: any) {
      toastService.error(err?.toString() || "Failed to delete entity-operation");
      console.error("Delete error:", err);
    }
  };
  const handleModalSave = () => {
    // Refresh the entity operation data after save, maintaining current pagination
    fetchEntityOperations(pagination.current, pagination.pageSize);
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
      render: (value: number) => (value === 1 ? "Active" : "Inactive"),
    },
    {
      title: "Action",
      dataIndex: "entityOperationId",
      render: (_, row) => (
        <Popconfirm
          title="Are you sure you want to delete this operation?"
          onConfirm={() => handleDelete(row.entityOperationId)}
          placement="left"
        >
          {hasPermission('WEBSITE_SETTINGS:DELETE') && (
            <DeleteOutlined
              style={{
                color: "red",
                fontSize: "18px",
              }}
            />
          )}
        </Popconfirm>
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
                    Add Entity & Operation
                  </Button>
                )}
              </Flex>

              <div style={{ textAlign: "center" }}>
                <Title level={3} style={{ margin: 0 }}>
                  Entity and Operation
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
                      title: "Entity and Operation",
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
              <Flex align="center" gap="large" style={{ marginBottom: 2 }}>
                <span
                  style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: 500, color: "#000" }}
                  onClick={() => navigate("/superadmin/website-settings")}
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
                    Add New Entity Operation
                  </Button>
                )}
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/*Search tab */}

      <Flex
        gap="small"
        wrap={false}
        style={{
          marginBottom: "4px",
          flexDirection: "row",
        }}
      >
        {hasPermission('WEBSITE_SETTINGS:VIEW_ALL') && (
          <Input
            placeholder="Search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onPressEnter={handleSearchClick}
          />
        )}
        {hasPermission('WEBSITE_SETTINGS:VIEW_ALL') && (
          <Button
            type="primary"
            icon={<SearchOutlined />}
            onClick={handleSearchClick}
            htmlType="button"
          >
          </Button>
        )}
        {hasPermission('WEBSITE_SETTINGS:VIEW_ALL') && (
          <Button
            icon={<ReloadOutlined />}
            onClick={handleResetClick}
            htmlType="button"
          >
          </Button>
        )}
      </Flex>

      {/* Content Section */}

      <div>
        {loading ? (
          <div style={{ textAlign: "center", padding: "50px", marginTop: 0 }}>
            <Spin size="large" />
          </div>
        ) : currentViewMode === "table" ? (
          /* Ant Design Table View - Desktop Only */
          <Table<RowType>
            rowKey={(record) => `${record.entityOperationId}`}
            columns={columns}
            dataSource={rows}
            pagination={{
              current: pagination.current,
              pageSize: pagination.pageSize,
              total: pagination.total,
              showSizeChanger: true,
              showQuickJumper: false,
              showTotal: (total, range) =>
                `${range[0]}-${range[1]} of ${total} entity operation`,
              onChange: handleTableChange,
              onShowSizeChange: handleTableChange,
            }}
            size="middle"
          />
        ) : (
          <>
            <Row gutter={[16, 16]} style={{ marginTop: 34 }}>
              {entityOperationData.map((entityOperation) => (
                <Col xs={24} sm={12} md={8} lg={6} xl={4} key={entityOperation.entityOperationId}>
                  <Card
                    title={entityOperation.entityName}
                    size={isMobile ? "default" : "small"}
                    extra={
                      <Popconfirm
                        title="Are you sure you want to delete this operation?"
                        onConfirm={() => handleDelete(entityOperation.entityOperationId)}
                        placement="left"
                      >
                        {hasPermission('WEBSITE_SETTINGS:DELETE') && (
                          <DeleteOutlined
                            style={{
                              color: "red",
                              fontSize: "18px",
                            }}
                          />
                        )}
                      </Popconfirm>
                    }
                    style={{ height: "100%" }}
                  >
                    <Flex justify="center">
                      <Tag
                        color={entityOperation.status === 1 ? "success" : "error"}
                        style={{
                          fontSize: isMobile ? "12px" : "11px",
                          padding: isMobile ? "4px 8px" : "2px 6px",
                        }}
                      >
                        {(entityOperation.status === 1 ? "Active" : "Inactive").toUpperCase()}
                      </Tag>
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
                    : `${range[0]}-${range[1]} of ${total} entity operation`
                }
                onChange={handleTableChange}
                onShowSizeChange={handleTableChange}
                size={isMobile ? "small" : "default"}
              />
            </Flex>
          </>
        )}
      </div>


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
