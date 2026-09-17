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
import AddEditRoleModal, { RoleData } from "./dialogs/AddEditRoleModal";
import { usePermissions } from "../../../hooks/usePermission";
import { usePageTitle } from "../../../hooks/usePageTitle";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const Roles: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const { hasPermission, checkUrlAccess, isLoading } = usePermissions();
  usePageTitle("Roles");

  const isMobile = !screens.md;
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedRole, setSelectedRole] = useState<RoleData | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [rolesData, setRolesData] = useState<RoleData[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [searchText, setSearchText] = useState("");

  // Force card view on mobile
  const currentViewMode = isMobile ? "card" : viewMode;

  const getStatusText = (isActive?: boolean): string =>
    isActive ? "Active" : "Inactive";
  const getStatusColor = (isActive?: boolean): string =>
    isActive ? "success" : "error";

  useEffect(() => {
    if (hasPermission("WEBSITE_SETTINGS:VIEW_ALL")) { fetchRoles(); }
  }, [hasPermission]);

  // Fetch roles
  const fetchRoles = async (page: number = 1, size: number = 10, search: string = searchText) => {
    setLoading(true);
    if (!hasPermission("WEBSITE_SETTINGS:VIEW_ALL")) {
      toastService.error("You do not have permission to view roles");
      setLoading(false);
      return;
    }
    try {
      const response = await superAdmin.searchRoles(search, page - 1, size);

      if (response && response.status === "success" && response.data) {
        const resultData = response.data.content || [];
        const total = response.data.totalElements || 0;
        const currentPage = (response.data.currentPage || 0) + 1;
        const pageSize = response.data.pageSize || size;

        const mappedRoles: RoleData[] = resultData.map((item: any) => ({
          roleId: item.roleId,
          roleCode: item.roleCode,
          roleDisplayName: item.roleDisplayName || "",
          roleDescription: item.roleDescription,
          isActive: item.isActive,
          roleType: item.roleType,
        }));

        setRolesData(mappedRoles);
        setPagination({
          current: currentPage,
          pageSize: pageSize,
          total: total,
        });
      } else {
        toastService.error(response?.message || "Failed to fetch roles");
        setRolesData([]);
        setPagination(prev => ({ ...prev, total: 0 }));
      }
    } catch (error: any) {
      toastService.error(error?.message || error || "Failed to fetch roles");
      setRolesData([]);
      console.error("Error fetching roles:", error);
    } finally {
      setLoading(false);
    }
  };

  // Pagination
  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchRoles(page, size, searchText.trim());
  };

  const handleSearchClick = () => {
    const trimmed = searchText.trim();
    if (!trimmed) {
      toastService.error("Enter at least one character");
      return;
    }
    fetchRoles(1, pagination.pageSize, trimmed);
  };

  const handleResetClick = () => {
    setSearchText("");
    fetchRoles(1, pagination.pageSize, "");
  };

  const handleAdd = () => {
    setModalMode("add");
    setSelectedRole(null);
    setModalOpen(true);
  };

  const handleEdit = (role: RoleData) => {
    setModalMode("edit");
    setSelectedRole(role);
    setModalOpen(true);
  };

  const handleModalSave = () => {
    fetchRoles(pagination.current, pagination.pageSize, searchText.trim());
  };

  const handleModalCancel = () => {
    setModalOpen(false);
    setSelectedRole(null);
  };

  const handleDelete = async (roleId: number) => {
    try {
      const response = await superAdmin.deleteRole(roleId);

      if (response?.status) {
        toastService.success(response?.message || "Role deleted successfully");
        fetchRoles(pagination.current, pagination.pageSize, searchText.trim());
      } else {
        toastService.error(response?.errmessage || "Failed to delete role");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to delete role");
      console.error("Error deleting role:", error);
    }
  };

  const columns: ColumnsType<RoleData> = [
    {
      title: "Role Code",
      dataIndex: "roleCode",
      key: "roleCode",
    },
    {
      title: "Display Name",
      key: "roleDisplayName",
      render: (_, record) => (
        <Flex align="center" gap={8}>
          <Typography.Text strong>{record.roleDisplayName}</Typography.Text>
        </Flex>
      ),
    },
    {
      title: "Description",
      dataIndex: "roleDescription",
      key: "roleDescription",
      ellipsis: true,
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "status",
      render: (isActive?: boolean) => (
        <Tag color={isActive ? "success" : "error"}>
          {getStatusText(isActive)}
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
            title="Delete Role"
            description="Are you sure you want to delete this role?"
            onConfirm={() => handleDelete(record.roleId || 0)}
            okText="Yes"
            cancelText="No"
            placement="left"
          >
            {hasPermission('WEBSITE_SETTINGS:DELETE') && (
              <Button type="text" danger icon={<DeleteOutlined />} />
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
                  Roles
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
                      title: "Roles",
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
              {hasPermission("WEBSITE_SETTINGS:CREATE") && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={handleAdd}
                >
                  Add Role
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
        <Table
          columns={columns}
          dataSource={rolesData}
          rowKey={(record) => record.roleId || record.roleCode}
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
            {rolesData.map((role, index) => (
              <Col xs={24} sm={12} md={8} lg={6} key={role.roleId || index}>
                <Card
                  title={
                    <Flex align="center" gap={8}>
                      <Typography.Text strong>
                        {role.roleDisplayName}
                      </Typography.Text>
                      {role.roleType && (
                        <Tag color="processing" bordered={false} style={{ margin: 0 }}>
                          {role.roleType}
                        </Tag>
                      )}
                    </Flex>
                  }
                  size={isMobile ? "default" : "small"}
                  extra={
                    <Space>
                      {hasPermission("WEBSITE_SETTINGS:UPDATE") && (
                        <Button
                          type="text"
                          icon={<EditOutlined />}
                          onClick={() => handleEdit(role)}
                        />
                      )}

                      <Popconfirm
                        title="Delete Role"
                        description="Are you sure you want to delete this role?"
                        onConfirm={() => handleDelete(role.roleId || 0)}
                        okText="Yes"
                        cancelText="No"
                        placement="left"
                      >
                        {hasPermission("WEBSITE_SETTINGS:DELETE") && (
                          <Button type="text" danger icon={<DeleteOutlined />} />
                        )}
                      </Popconfirm>
                    </Space>
                  }
                >
                  <Flex vertical gap="small">
                    <Flex justify="space-between" align="center">
                      <span>Status</span>
                      <Tag color={getStatusColor(role.isActive)}>
                        {getStatusText(role.isActive)}
                      </Tag>
                    </Flex>
                    {role.roleDescription && (
                      <div
                        style={{
                          marginTop: 8,
                          color: "rgba(0, 0, 0, 0.45)",
                          fontSize: "13px",
                          minHeight: "36px",
                        }}
                      >
                        {role.roleDescription}
                      </div>
                    )}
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

      {/* Role Modal */}
      <AddEditRoleModal
        open={modalOpen}
        onCancel={handleModalCancel}
        onSave={handleModalSave}
        roleData={selectedRole}
        mode={modalMode}
      />
    </div>
  );
};

export default Roles;
