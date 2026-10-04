import React, { useState, useEffect } from "react";
import {
  Table,
  Button,
  Switch,
  Space,
  Card,
  Spin,
  Row,
  Input,
  Col,
  Typography,
  Breadcrumb,
  Grid,
  Pagination,
  Flex,
} from "antd";
import {
  SearchOutlined,
  ReloadOutlined,
  TableOutlined,
  AppstoreOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  DownloadOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { usePermissions } from "../../../hooks/usePermission";
import RolePermissionImportModal from "./RolePermissionImportModal";
import "./RolePermission.css";

interface PermissionRow {
  id: number;
  entity: string;
  operation: string;
  groupRowSpan?: number;
  [key: string]: string | number | undefined;
}

interface Role {
  id: number;
  code: string;
}

const { Title } = Typography;
const { useBreakpoint } = Grid;

const RolePermission: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Role Permissions");

  const [searchText, setSearchText] = useState("");
  const [permissions, setPermissions] = useState<PermissionRow[]>([]);
  const [columns, setColumns] = useState<ColumnsType<PermissionRow>>([]);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [roles, setRoles] = useState<Role[]>([]);
  const { hasPermission } = usePermissions();
  const canImport = hasPermission("WEBSITE_SETTINGS:CREATE");
  const [importOpen, setImportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  const formatTitle = (key: string) =>
    key.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase());

  // Create a mapping between role keys in permissions and actual role names
  const getRoleMapping = () => {
    const mapping: Record<string, Role> = {};
    roles.forEach((role) => {
      mapping[role.code] = role;
      mapping[role.code.toLowerCase()] = role;
    });
    return mapping;
  };

  // Fetch roles (REST)
  const fetchRoles = async (): Promise<Role[] | undefined> => {
    try {
      const response = await superAdmin.getRoles();
      const data = Array.isArray(response?.data) ? response.data : response?.data?.data;
      if (Array.isArray(data)) {
        const mapped = data.map((r: any) => ({
          id: r.roleId,
          code: r.roleCode,
        }));
        setRoles(mapped);
        return mapped;
      } else {
        toastService.error(response?.message || "Failed to fetch roles");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to fetch roles");
    }
    return undefined;
  };

  // Machine-readable export of every role and its grants, to import into another environment.
  const exportRolesJson = async () => {
    setExporting(true);
    try {
      const { blob, filename } = await superAdmin.exportRoleSync();
      saveAs(blob, filename);
    } catch (error: any) {
      toastService.error(typeof error === "string" ? error : error?.message || "Failed to export roles");
    } finally {
      setExporting(false);
    }
  };

  // After an import, new roles may exist: reload the role columns and the current page of the matrix.
  const handleImported = async () => {
    const freshRoles = await fetchRoles();
    await fetchPermissions(pagination.current, pagination.pageSize, searchText.trim(), freshRoles);
  };

  // Fetch permissions matrix using the correct getAllRolesPermissions endpoint
  const fetchPermissions = async (page = 1, size = 10, search = "", rolesToUse?: Role[]) => {
    // Use provided roles or fall back to state
    const activeRoles = rolesToUse || roles;

    // If no roles available, don't fetch permissions
    if (activeRoles.length === 0) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // Call the correct API endpoint: POST /api/v1/getAllRolesPermissions
      const request = {
        search: {
          searchTerm: search
        },
        gridProperties: {
          pageNumber: page,
          pageSize: size
        }
      };

      const response = await superAdmin.getAllRolesPermission(request);

      // Response structure: { status: true, data: { result: [...], pageData: {...} } }
      if (response?.status && response?.data?.result) {
        const matrixData = response.data.result;

        // Transform and Group the matrix data
        const transformedRows = transformData(matrixData, activeRoles);

        setPermissions(transformedRows);
        setPagination({
          current: response.data.pageData?.pageNumber || page,
          pageSize: size,
          total: response.data.pageData?.total || transformedRows.length,
        });
      } else {
        toastService.error(response?.message || "Failed to fetch role permissions");
        setPermissions([]);
        setPagination({ current: 1, pageSize: size, total: 0 });
      }
    } catch (error: any) {
      console.error("Error fetching role permissions:", error);
      toastService.error(error?.message || "Failed to fetch role permissions");
      setPermissions([]);
      setPagination({ current: 1, pageSize: size, total: 0 });
    } finally {
      setLoading(false);
    }
  };

  // Helper function to transform and group data by entity
  const transformData = (data: any[], activeRoles: Role[]): PermissionRow[] => {
    const rows: PermissionRow[] = [];
    const entityGroups = new Map<string, any[]>();

    // Step 1: Group by entity to handle row merging
    data.forEach(item => {
      const entity = item.entity || "GENERAL";
      if (!entityGroups.has(entity)) {
        entityGroups.set(entity, []);
      }
      entityGroups.get(entity)!.push(item);
    });

    // Step 2: Build the rows with groupRowSpan logic
    entityGroups.forEach((items, entityName) => {
      items.forEach((item, index) => {
        const row: PermissionRow = {
          id: item.id || Math.random(),
          entity: entityName,
          operation: item.operation || "",
          groupRowSpan: index === 0 ? items.length : 0,
        };

        // Add role permissions
        activeRoles.forEach(role => {
          row[role.code] = item[role.code] === true || item[role.code] === 1 ? 1 : 0;
        });

        rows.push(row);
      });
    });

    return rows;
  };

  // Handle toggle switch
  const handleToggle = async (
    record: PermissionRow,
    roleKey: string,
    checked: boolean
  ) => {
    try {
      const roleMapping = getRoleMapping();
      const role = roleMapping[roleKey];

      if (!role) {
        toastService.error(`Role ${roleKey} not found`);
        return;
      }

      // Use the correct updateRolePermission endpoint
      // Request format: { roleId: number, entityOperationId: number, value: number }
      const response = await superAdmin.updateRolePermission({
        roleId: role.id,
        entityOperationId: record.id,
        value: checked ? 1 : 0
      });

      if (response?.status === "success" || response?.status === true) {
        toastService.success(
          response.message || `Updated ${roleKey} permission successfully`
        );
        setPermissions((prev) =>
          prev.map((p) =>
            p.id === record.id ? { ...p, [roleKey]: checked ? 1 : 0 } : p
          )
        );
      } else {
        toastService.error(response?.message || "Update failed");
      }
    } catch (err: any) {
      toastService.error(err?.message || "Failed to update role permission");
    }
  };

  // Build columns dynamically
  useEffect(() => {
    if (roles.length > 0 && permissions.length > 0) {
      const dynamicColumns: ColumnsType<PermissionRow> = Object.keys(permissions[0])
        .filter((k) => k !== "id" && k !== "groupRowSpan")
        .map((key, index) => {
          const isEntityColumn = key === "entity";
          const isOperationColumn = key === "operation";

          return {
            title: isEntityColumn || isOperationColumn
              ? formatTitle(key)
              : getRoleMapping()[key]?.code || formatTitle(key),
            dataIndex: key,
            key,
            width: index < 2 ? 180 : 120,
            fixed: index < 2 ? "left" : undefined,
            onCell: isEntityColumn
              ? (record: PermissionRow) => ({ rowSpan: record.groupRowSpan })
              : undefined,
            render: (value: any, record: PermissionRow) => {
              if (isEntityColumn || isOperationColumn) {
                return <span style={{ fontWeight: isEntityColumn ? 600 : 400 }}>{value}</span>;
              }
              return (
                <Switch
                  checked={value === 1}
                  onChange={(checked) => handleToggle(record, key, checked)}
                  size="small"
                />
              );
            },
          };
        });
      setColumns(dynamicColumns);
    }
  }, [roles, permissions]);

  // Initialize: Fetch roles on mount
  useEffect(() => {
    fetchRoles();
  }, []);

  // Fetch permissions when roles are first loaded (initial load only)
  useEffect(() => {
    if (roles.length > 0 && permissions.length === 0) {
      fetchPermissions(1, pagination.pageSize, "", roles);
    }
  }, [roles]);

  const handleSearch = () => {
    const trimmed = searchText.trim();
    if (!trimmed) {
      toastService.error("Enter at least one character");
      return;
    }
    fetchPermissions(1, pagination.pageSize, trimmed);
  };

  const handleReset = () => {
    setSearchText("");
    fetchPermissions(1, pagination.pageSize, "");
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchPermissions(page, size, searchText.trim());
  };

  // Excel Export for Role permissions
  const exportToExcel = async () => {
    if (permissions.length === 0) {
      toastService.info("No data available to export");
      return;
    }

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Role Permissions");

    const roleKeys = Object.keys(permissions[0]).filter(
      (k) => !["id", "entity", "operation"].includes(k)
    );

    worksheet.columns = [
      { header: "Entity", key: "entity", width: 20 },
      { header: "Operation", key: "operation", width: 20 },
      ...roleKeys.map((roleKey) => ({
        header: getRoleMapping()[roleKey]?.code || formatTitle(roleKey),
        key: roleKey,
        width: 20,
      })),
    ];

    worksheet.getRow(1).eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1976D2" },
      };
      cell.alignment = { horizontal: "center", vertical: "middle" };
      cell.border = {
        top: { style: "thin" },
        bottom: { style: "thin" },
        left: { style: "thin" },
        right: { style: "thin" },
      };
    });

    permissions.forEach((perm) => {
      const row: any = {
        entity: perm.entity,
        operation: perm.operation,
      };

      roleKeys.forEach((roleKey) => {
        row[roleKey] = perm[roleKey] === 1 ? "Yes" : "No";
      });

      worksheet.addRow(row);
    });

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        row.eachCell((cell, colNumber) => {
          cell.alignment = { horizontal: "center", vertical: "middle" };
          cell.border = {
            top: { style: "thin" },
            bottom: { style: "thin" },
            left: { style: "thin" },
            right: { style: "thin" },
          };

          if (cell.value === "Yes") {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFBBDEFB" },
            };
          } else if (cell.value === "No") {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFF5F5F5" },
            };
          }
        });
      }
    });

    worksheet.views = [{ state: "frozen", ySplit: 1 }];

    // Export
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(blob, "RolePermissions_Matrix.xlsx");
    toastService.success("Excel exported successfully!");
  };

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      {/* Header */}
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
                  Role Permissions
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Website Settings",
                      onClick: () => navigate("/superadmin/website-settings"),
                    },
                    { title: "Role Permissions" },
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
              <Button icon={<DownloadOutlined />} loading={exporting} onClick={exportRolesJson}>
                Export JSON
              </Button>
              {canImport && (
                <Button icon={<UploadOutlined />} onClick={() => setImportOpen(true)}>
                  Import
                </Button>
              )}
              <Button
                type="primary"
                icon={<TableOutlined />}
                onClick={exportToExcel}
                style={{ backgroundColor: "#1890ff", borderColor: "#1890ff" }}
              >
                Download Excel
              </Button>
            </Flex>
          </Flex>
        </Col>
      </Row>

      {/* Search */}
      <Flex gap="small" style={{ marginBottom: 16 }}>
        <Input
          placeholder="Search"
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

      {/* Content */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "50px" }}>
          <Spin size="large" />
        </div>
      ) : currentViewMode === "table" ? (
        <Table
          rowKey={(record) => record.id}
          className="zebra-rows"
          rowClassName={(_, index) => (index % 2 === 1 ? "zebra-odd" : "")}
          columns={columns}
          dataSource={permissions}
          bordered
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            onChange: handleTableChange,
            onShowSizeChange: handleTableChange,
          }}
          scroll={{ x: "max-content" }}
        />
      ) : (
        <>
          <Row gutter={[16, 16]}>
            {permissions.map((perm) => (
              <Col xs={24} sm={12} md={8} lg={6} key={perm.id}>
                <Card
                  title={`${perm.entity} → ${perm.operation}`}
                  size={isMobile ? "default" : "small"}
                >
                  <Flex vertical gap="small">
                    {Object.keys(perm)
                      .filter(
                        (k) => k !== "entity" && k !== "operation" && k !== "id" && k !== "groupRowSpan"
                      )
                      .map((roleKey) => (
                        <Flex
                          key={roleKey}
                          justify="space-between"
                          align="center"
                          style={{ padding: "4px 0" }}
                        >
                          <span style={{ fontWeight: 500 }}>
                            {roleKey === "entity" || roleKey === "operation"
                              ? formatTitle(roleKey)
                              : getRoleMapping()[roleKey]?.code || formatTitle(roleKey)}
                          </span>
                          <Switch
                            checked={perm[roleKey] === 1}
                            onChange={(checked) =>
                              handleToggle(perm, roleKey, checked)
                            }
                            size="small"
                          />
                        </Flex>
                      ))}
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
      <RolePermissionImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={handleImported}
      />
    </div>
  );
};

export default RolePermission;

