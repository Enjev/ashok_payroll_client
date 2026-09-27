import React, { useState, useEffect } from "react";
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
  Grid,
  Space,
  Switch,
  Breadcrumb,
  Flex,
  Input,
  Pagination,
  Popconfirm, // Import Popconfirm
} from "antd";
import { SearchOutlined, ReloadOutlined } from "@ant-design/icons";
import {
  EditOutlined,
  PlusOutlined,
  DeleteOutlined,
  TableOutlined,
  AppstoreOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import "./AccessRoles.css";

import AddEditAccessRoleModal from "./dialogs/AddEditAccessRoleModal";
import { usePermissions } from "../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../constants/permissions";

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface AccessRole {
  accessRoleId?: number;
  accessId?: number; //primary key
  accessRoleName: string;
  roleId: number;
  roleName?: string;
  roleCode?: string;
  status?: number;
  isActive?: boolean;
  createdBy?: number;
  updatedBy?: number;
  createdAt?: string;
  updatedAt?: string;
}

const AccessRoles: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const { hasPermission, checkUrlAccess, isLoading } = usePermissions();
  const isMobile = !screens.md;

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [accessRoles, setAccessRoles] = useState<AccessRole[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [searchText, setSearchText] = useState("");
  const currentViewMode = isMobile ? "card" : viewMode;
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedRole, setSelectedRole] = useState<AccessRole | null>(null);

  // Fetch roles
  const fetchRoles = async (
    page: number = 1,
    size: number = 10,
    search: string = searchText
  ) => {
    setLoading(true);
    if (!hasPermission(perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL))) {
      toastService.error("You do not have permission to view access roles");
      setLoading(false);
      return;
    }
    try {
      const response = await superAdmin.searchAccessRoles(search, page - 1, size);

      if (response && response.status === "success" && response.data) {
        const resultData = response.data.content || [];
        const total = response.data.totalElements || 0;
        const currentPage = (response.data.number || 0) + 1;
        const pageSize = response.data.size || size;

        // Map backend fields to frontend AccessRole interface
        const mappedRoles: AccessRole[] = resultData.map((apiRole: any) => ({
          accessRoleId: apiRole.accessRoleId,
          accessId: apiRole.accessRoleId,
          accessRoleName: apiRole.accessRoleName,
          roleId: apiRole.roleId,
          roleName: apiRole.roleName,
          roleCode: apiRole.roleCode,
          status: apiRole.isActive ? 1 : 0,
          isActive: apiRole.isActive,
        }));

        setAccessRoles(mappedRoles);
        setPagination({
          current: currentPage,
          pageSize: pageSize,
          total: total,
        });
      } else {
        toastService.error(response?.message || "Failed to fetch access roles");
        setAccessRoles([]);
        setPagination(prev => ({ ...prev, total: 0 }));
      }
    } catch (error: any) {
      toastService.error(error?.message || error || "Failed to fetch roles");
      setAccessRoles([]);
      console.error("Error fetching roles:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasPermission(perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL))) {
      fetchRoles(pagination.current, pagination.pageSize);
    }
  }, []);

  const handleTableChange = (page: number, pageSize?: number) => {
    fetchRoles(page, pageSize || pagination.pageSize, searchText.trim());
  };

  //add
  const handleEdit = (role: AccessRole) => {
    setSelectedRole(role);
    setModalMode("edit");
    setModalOpen(true);
  };

  const handleModalSave = () => {
    fetchRoles(pagination.current, pagination.pageSize);
  };

  const handleModalCancel = () => {
    setModalOpen(false);
    setSelectedRole(null);
  };

  //  handleDelete now assumes Popconfirm will handle confirmation

  const handleDelete = async (accessRoleId: number) => {
    try {
      const response = await superAdmin.deleteAccessRole(accessRoleId);

      if (response.status) {
        toastService.success(response.message || "Access Role deleted successfully");
        fetchRoles(pagination.current, pagination.pageSize);
      } else {
        toastService.error(response.errmessage || "Failed to delete role");
      }
    } catch (error: any) {
      toastService.error(error?.errmessage || "Failed to delete role");
      console.error("Error deleting role:", error);
    }
  };

  // Flatten table data with rowSpan for AccessRoleName
  const tableData = accessRoles.map((role, index, arr) => {
    const sameGroupCount = arr.filter(
      (r) => r.accessRoleName === role.accessRoleName
    ).length;
    const firstIndex = arr.findIndex(
      (r) => r.accessRoleName === role.accessRoleName
    );
    const accessId = role.accessId || role.accessRoleId || 0;
    return {
      key: accessId,
      accessRoleId: accessId,
      accessId: accessId,
      accessRoleName: role.accessRoleName,
      roleName: role.roleName || role.roleCode,
      status: role.status !== undefined ? role.status : (role.isActive ? 1 : 0),
      roleId: role.roleId,
      rowSpan: index === firstIndex ? sameGroupCount : 0,
    };
  });

  const handleSearchClick = () => {
    fetchRoles(1, pagination.pageSize, searchText.trim());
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

  // Table columns
  const columns: ColumnsType<(typeof tableData)[0]> = [
    {
      title: "Access Role Name",
      dataIndex: "accessRoleName",
      render: (value) => value, // just render text
      onCell: (row) => ({
        rowSpan: row.rowSpan,
      }),

    },

    { title: "Role", dataIndex: "roleName" },
    {
      title: "Status",
      dataIndex: "status",

      render: (status: number) => (
        <Tag color={status === 1 ? "success" : "error"}>
          {status === 1 ? "Active" : "Inactive"}
        </Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 100,
      render: (_, record) => (
        <Space>
          {hasPermission(perm(ENTITY.WEBSITE_SETTINGS, OP.UPDATE)) && (
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => {
                const originalRole = accessRoles.find(
                  (r) => (r.accessId || r.accessRoleId) === record.accessRoleId
                );
                if (originalRole) handleEdit(originalRole);
              }}
            />
          )}

          {hasPermission(perm(ENTITY.WEBSITE_SETTINGS, OP.DELETE)) && (
            <Popconfirm
              title="Are you sure you want to delete this role?"
              okText="Yes"
              cancelText="No"
              onConfirm={() => {
                const id = record.accessRoleId || record.accessId;
                if (id) handleDelete(id);
              }}
              placement="left"
            >
              <Button
                type="text"
                icon={<DeleteOutlined />}
                danger
                title="Delete Role"
              />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      {/* Breadcrumb Header */}

      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col xs={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center">
                <span
                  style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: 500, color: "#000" }}
                  onClick={() => navigate("/superadmin/website-settings")}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                {hasPermission(perm(ENTITY.WEBSITE_SETTINGS, OP.CREATE)) && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={handleAdd}
                    size="small"
                  >
                    Add Role
                  </Button>
                )}
              </Flex>
              <div>
                                <Title level={3} style={{ margin: 0 }}>
                  Access Roles
                </Title>
                <Breadcrumb
                  style={{ marginTop: 4 }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: (
                        <>
                          <SettingOutlined />
                          <span>Settings</span>
                        </>
                      ),
                      onClick: () => navigate("/superadmin/website-settings"),
                    },
                    { title: "Access Roles" },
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
                    Access Roles
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      {
                        title: (
                          <>
                            <SettingOutlined />
                            <span>Settings</span>
                          </>
                        ),
                        onClick: () => navigate("/superadmin/website-settings"),
                      },
                      { title: "Access Roles" },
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
                {hasPermission(perm(ENTITY.WEBSITE_SETTINGS, OP.CREATE)) && (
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
          )}
        </Col>
      </Row>
      {/* Search bar section */}
      <div>
      <Flex gap="small" style={{ marginBottom: 16 }}>
        {hasPermission(perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)) && (
          <>
            <Input
              placeholder="Search by entity or operation"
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
      </div>
      {/* Content */}
      <div>

        {loading ? (
          <div style={{ textAlign: "center", padding: 50 }}>
            <Spin size="large" />
          </div>
        ) : currentViewMode === "table" ? (
          <Table
            columns={columns}
            dataSource={tableData}
            rowKey={(record) => record.accessRoleId || record.accessRoleName}
            pagination={{
              current: pagination.current,
              pageSize: pagination.pageSize,
              total: pagination.total,
              showSizeChanger: true,
              onChange: handleTableChange,
              onShowSizeChange: handleTableChange,
              showTotal: (total, range) =>
                `${range[0]}-${range[1]} of ${total} roles`,
            }}
            size="middle"
            scroll={{ x: "max-content" }}
          />
        ) : (
          <>
            <Row gutter={[16, 16]}>
              {accessRoles.map((role) => (
                <Col xs={24} sm={12} md={8} lg={6} xl={4} key={role.accessRoleId}>
                  <Card
                    title={role.accessRoleName}
                    size={isMobile ? "default" : "small"}
                    extra={
                      <Space>
                        {hasPermission(perm(ENTITY.WEBSITE_SETTINGS, OP.UPDATE)) && (
                          <Button
                            type="text"
                            icon={<EditOutlined />}
                            onClick={() => handleEdit(role)}
                          />
                        )}
                        {hasPermission(perm(ENTITY.WEBSITE_SETTINGS, OP.DELETE)) && (
                          <Popconfirm
                            title="Are you sure you want to delete this role?"
                            okText="Yes"
                            cancelText="No"
                            onConfirm={() => {
                              const id = role.accessId || role.accessRoleId;
                              if (id) handleDelete(id);
                            }}
                            placement="left"
                          >
                            <Button
                              type="text"
                              icon={<DeleteOutlined />}
                              danger
                              title="Delete Role"
                            />
                          </Popconfirm>
                        )}
                      </Space>
                    }
                  >
                    <Tag color={role.status === 1 ? "success" : "error"}>
                      {role.status === 1 ? "ACTIVE" : "INACTIVE"}
                    </Tag>
                  </Card>
                </Col>
              ))}
            </Row>

            {/* Pagination for Card View */}
            <Flex justify="center" style={{ marginTop: 24 }}>
              <Pagination
                current={pagination.current}
                pageSize={pagination.pageSize}
                total={pagination.total}
                showSizeChanger={!isMobile}
                showTotal={(total, range) =>
                  isMobile
                    ? `${range[0]}-${range[1]} of ${total}`
                    : `${range[0]}-${range[1]} of ${total} roles`
                }
                onChange={handleTableChange}
                onShowSizeChange={handleTableChange}
                size={isMobile ? "small" : "default"}
              />
            </Flex>
          </>
        )}
      </div>
      {/* Role Modal */}
      <AddEditAccessRoleModal
        open={modalOpen}
        onCancel={handleModalCancel}
        onSave={handleModalSave}
        roleData={selectedRole ? {
          ...(selectedRole.accessId || selectedRole.accessRoleId ? { accessRoleId: selectedRole.accessId || selectedRole.accessRoleId } : {}),
          accessRoleName: selectedRole.accessRoleName,
          roleId: selectedRole.roleId,
          ...(selectedRole.roleName || selectedRole.roleCode ? { roleName: selectedRole.roleName || selectedRole.roleCode } : {}),
          status: selectedRole.status !== undefined ? selectedRole.status : (selectedRole.isActive ? 1 : 0),
        } : null}
        mode={modalMode}
      />
    </div>
  );
};

export default AccessRoles;
