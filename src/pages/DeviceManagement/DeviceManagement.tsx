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
  Modal,
  Form,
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
  LockOutlined,
  DeleteOutlined,
  HistoryOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { deviceService } from "../../services/api.services";
import toastService from "../../utils/toastService";
import { usePermissions } from "../../hooks/usePermission";
import AddEditDevice, { DeviceData } from "./Dialog/AddEditDevice";
import { getErrorMessage } from "../../utils/errorMessage";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const DeviceManagement: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission("ATTENDANCE_DEVICE:CREATE");
  const canUpdate = hasPermission("ATTENDANCE_DEVICE:UPDATE");

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<DeviceData | null>(null);
  const [devices, setDevices] = useState<DeviceData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetDevice, setResetDevice] = useState<DeviceData | null>(null);
  const [resetForm] = Form.useForm();
  const [resetLoading, setResetLoading] = useState(false);

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  useEffect(() => {
    fetchDevices();
  }, []);

  const fetchDevices = async (
    page: number = 1,
    size: number = 10,
    search: string = ""
  ) => {
    setLoading(true);
    try {
      const response = await deviceService.getDevices(search, page - 1, size);
      if (response?.status && response.data) {
        const content = response.data.content || [];
        const mappedDevices: DeviceData[] = content.map((d: any) => ({
          deviceId: d.deviceId,
          deviceNo: d.deviceNo,
          deviceName: d.deviceName,
          deviceType: d.deviceType || "IN_AND_OUT",
          esslSerial: d.esslSerial,
          deviceUsername: d.deviceUsername,
          locationId: d.locationId,
          branchId: d.branchId,
          branchName: d.branchName,
          isActive: d.isActive,
          lastLoginAt: d.lastLoginAt,
        }));
        setDevices(mappedDevices);
        setPagination({
          // Spring Page fields: number (0-based), size, totalElements
          current: (response.data.number ?? 0) + 1,
          pageSize: response.data.size || size,
          total: response.data.totalElements || 0,
        });
      } else {
        toastService.error(response?.message || "Failed to fetch devices");
        setDevices([]);
      }
    } catch (error: any) {
      toastService.error(getErrorMessage(error, "Failed to fetch devices"));
      setDevices([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchDevices(1, pagination.pageSize, searchText.trim());
  };

  const handleReset = () => {
    setSearchText("");
    fetchDevices(1, pagination.pageSize);
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchDevices(page, size, searchText.trim());
  };

  const handleAdd = () => {
    setSelectedDevice(null);
    setAddModalOpen(true);
  };

  const handleEdit = (record: DeviceData) => {
    setSelectedDevice(record);
    setEditModalOpen(true);
  };

  const handleToggleStatus = async (record: DeviceData) => {
    const newStatus = !record.isActive;
    try {
      await deviceService.toggleDeviceStatus(record.deviceId, newStatus);
      toastService.success(
        `Device ${newStatus ? "activated" : "deactivated"} successfully`
      );
      fetchDevices(pagination.current, pagination.pageSize, searchText.trim());
    } catch (error: any) {
      toastService.error(getErrorMessage(error, "Failed to update device status"));
    }
  };

  const handleResetPassword = (record: DeviceData) => {
    setResetDevice(record);
    resetForm.resetFields();
    setResetModalOpen(true);
  };

  const handleResetPasswordSubmit = async () => {
    if (!resetDevice) return;
    try {
      const values = await resetForm.validateFields();
      setResetLoading(true);
      await deviceService.resetDevicePassword(
        resetDevice.deviceId,
        values.newPassword
      );
      toastService.success("Device password reset successfully");
      setResetModalOpen(false);
      setResetDevice(null);
    } catch (error: any) {
      toastService.error(getErrorMessage(error, "Failed to reset password"));
    } finally {
      setResetLoading(false);
    }
  };

  const columns: ColumnsType<DeviceData> = [
    {
      title: "No",
      dataIndex: "deviceNo",
      key: "deviceNo",
      width: 70,
      render: (val?: number) => (val != null ? <Text strong>{val}</Text> : "-"),
    },
    {
      title: "Device Name",
      dataIndex: "deviceName",
      key: "deviceName",
    },
    {
      title: "Direction / Type",
      dataIndex: "deviceType",
      key: "deviceType",
      render: (type?: string) => {
        if (type === "IN") return <Tag color="success">IN ONLY</Tag>;
        if (type === "OUT") return <Tag color="orange">OUT ONLY</Tag>;
        return <Tag color="blue">IN & OUT</Tag>;
      },
    },
    {
      title: "eSSL Serial",
      dataIndex: "esslSerial",
      key: "esslSerial",
      render: (val?: string) => (val ? <Text code>{val}</Text> : "-"),
    },
    {
      title: "Branch",
      dataIndex: "branchName",
      key: "branchName",
      render: (val?: string) => val || "-",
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
      title: "Last Login",
      dataIndex: "lastLoginAt",
      key: "lastLoginAt",
      render: (val: string) =>
        val ? new Date(val).toLocaleString() : "Never",
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, record) => (
        <Space>
          {canUpdate && (
            <Button type="link" icon={<EditOutlined />} onClick={() => handleEdit(record)} />
          )}
          {canUpdate && (
            <Button
              type="link"
              icon={<LockOutlined />}
              onClick={() => handleResetPassword(record)}
              title="Reset Password"
            />
          )}
          <Switch
            size="small"
            checked={record.isActive}
            onChange={() => handleToggleStatus(record)}
            disabled={!canUpdate}
          />
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
            <Flex align="center" gap="large">
              <span
                onClick={() => navigate("/payrollsettings")}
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
                  Device Management
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    { title: "Master Setting", onClick: () => navigate("/payrollsettings") },
                    { title: "Device Management" },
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
              {canCreate && (
                <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                  Register Device
                </Button>
              )}
            </Flex>
          </Flex>
        </Col>
      </Row>

      <Flex gap="small" style={{ marginBottom: 16 }}>
        <Input
          placeholder="Search by device name or serial"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onPressEnter={handleSearch}
          allowClear
          style={{ height: "32px" }}
        />
        <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch} style={{ height: "32px" }}>
          {!isMobile && "Apply"}
        </Button>
        <Button icon={<ReloadOutlined />} onClick={handleReset} style={{ height: "32px" }}>
          {!isMobile && "Reset"}
        </Button>
      </Flex>

      {loading ? (
        <div style={{ textAlign: "center", padding: "50px" }}>
          <Spin size="large" />
        </div>
      ) : currentViewMode === "table" ? (
        <Table
          rowKey="deviceId"
          columns={columns}
          dataSource={devices}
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
          {devices.map((device) => (
            <Col xs={24} sm={12} md={8} lg={6} key={device.deviceId}>
              <Card
                title={device.deviceName}
                size={isMobile ? "default" : "small"}
                extra={
                  <Space>
                    {canUpdate && (
                      <Button type="text" icon={<EditOutlined />} onClick={() => handleEdit(device)} />
                    )}
                    <Switch
                      size="small"
                      checked={device.isActive}
                      onChange={() => handleToggleStatus(device)}
                      disabled={!canUpdate}
                    />
                  </Space>
                }
              >
                <Flex vertical gap="small">
                  {device.deviceNo != null && (
                    <Flex justify="space-between">
                      <Text type="secondary">Device No</Text>
                      <Text strong>{device.deviceNo}</Text>
                    </Flex>
                  )}
                  <Flex justify="space-between">
                    <Text type="secondary">Direction</Text>
                    {device.deviceType === "IN" ? (
                      <Tag color="success">IN ONLY</Tag>
                    ) : device.deviceType === "OUT" ? (
                      <Tag color="orange">OUT ONLY</Tag>
                    ) : (
                      <Tag color="blue">IN & OUT</Tag>
                    )}
                  </Flex>
                  {device.esslSerial && (
                    <Flex justify="space-between">
                      <Text type="secondary">Serial</Text>
                      <Text code>{device.esslSerial}</Text>
                    </Flex>
                  )}

                  <Flex justify="space-between">
                    <Text type="secondary">Status</Text>
                    <Tag color={device.isActive ? "success" : "error"}>
                      {device.isActive ? "Active" : "Inactive"}
                    </Tag>
                  </Flex>
                  <Flex justify="space-between">
                    <Text type="secondary">Last Login</Text>
                    <Text>{device.lastLoginAt ? new Date(device.lastLoginAt).toLocaleDateString() : "Never"}</Text>
                  </Flex>
                  {canUpdate && (
                    <Button
                      type="link"
                      icon={<LockOutlined />}
                      onClick={() => handleResetPassword(device)}
                      style={{ padding: 0 }}
                    >
                      Reset Password
                    </Button>
                  )}
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {/* Add Device Modal */}
      <AddEditDevice
        open={addModalOpen}
        device={null}
        mode="add"
        onSave={() => {
          setAddModalOpen(false);
          fetchDevices(pagination.current, pagination.pageSize, searchText.trim());
        }}
        onCancel={() => setAddModalOpen(false)}
      />

      {/* Edit Device Modal */}
      <AddEditDevice
        open={editModalOpen}
        device={selectedDevice}
        mode="edit"
        onSave={() => {
          setEditModalOpen(false);
          fetchDevices(pagination.current, pagination.pageSize, searchText.trim());
        }}
        onCancel={() => setEditModalOpen(false)}
      />

      {/* Reset Password Modal */}
      <Modal
        title="Reset Device Password"
        open={resetModalOpen}
        onCancel={() => {
          setResetModalOpen(false);
          setResetDevice(null);
        }}
        footer={
          <Space>
            <Button onClick={() => setResetModalOpen(false)}>Cancel</Button>
            <Button type="primary" loading={resetLoading} onClick={handleResetPasswordSubmit}>
              Reset Password
            </Button>
          </Space>
        }
        width={400}
      >
        <p>
          Reset the password for device{" "}
          <strong>{resetDevice?.deviceName}</strong>?
        </p>
        <Form form={resetForm} layout="vertical">
          <Form.Item
            name="newPassword"
            label="New Password"
            rules={[
              { required: true, message: "Please enter a new password" },
              { min: 8, message: "Password must be at least 8 characters" },
            ]}
          >
            <Input.Password placeholder="Enter new password" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="Confirm Password"
            dependencies={["newPassword"]}
            rules={[
              { required: true, message: "Please confirm password" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("newPassword") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error("Passwords do not match"));
                },
              }),
            ]}
          >
            <Input.Password placeholder="Confirm new password" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default DeviceManagement;
