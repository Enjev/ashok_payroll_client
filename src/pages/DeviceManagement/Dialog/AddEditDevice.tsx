import React, { useEffect, useState } from "react";
import {
  Modal,
  Form,
  Input,
  Select,
  Button,
  Space,
  Typography,
} from "antd";
import { EyeInvisibleOutlined, EyeTwoTone } from "@ant-design/icons";
import { deviceService, superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";

const { Text } = Typography;
const { Option } = Select;

export interface DeviceData {
  deviceId: number;
  deviceName: string;
  deviceUsername: string;
  locationId?: number;
  branchId?: number;
  isActive: boolean;
  lastLoginAt?: string;
}

interface AddEditDeviceProps {
  open: boolean;
  device: DeviceData | null;
  mode: "add" | "edit";
  onSave: () => void;
  onCancel: () => void;
}

const AddEditDevice: React.FC<AddEditDeviceProps> = ({
  open,
  device,
  mode,
  onSave,
  onCancel,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [branches, setBranches] = useState<any[]>([]);

  useEffect(() => {
    if (open && mode === "edit" && device) {
      form.setFieldsValue({
        deviceName: device.deviceName,
        deviceUsername: device.deviceUsername,
        branchId: device.branchId,
        locationId: device.locationId,
      });
    } else if (open && mode === "add") {
      form.resetFields();
    }
    if (open) {
      fetchBranches();
    }
  }, [open, mode, device]);

  const fetchBranches = async () => {
    try {
      const response = await superAdmin.getAllActiveBranches?.() || { data: [] };
      if (response?.status && response.data) {
        setBranches(Array.isArray(response.data) ? response.data : response.data.content || []);
      }
    } catch {
      setBranches([]);
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      if (mode === "add") {
        await deviceService.registerDevice({
          deviceName: values.deviceName,
          deviceUsername: values.deviceUsername,
          password: values.password,
          pin: values.pin,
          branchId: values.branchId,
          locationId: values.locationId,
        });
        toastService.success("Device registered successfully");
      } else if (mode === "edit" && device) {
        await deviceService.updateDevice(device.deviceId, {
          deviceName: values.deviceName,
          branchId: values.branchId,
          locationId: values.locationId,
        });
        toastService.success("Device updated successfully");
      }

      form.resetFields();
      onSave();
    } catch (error: any) {
      toastService.error(
        error?.response?.data?.message || error?.message || "Operation failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title={mode === "add" ? "Register Device" : "Edit Device"}
      open={open}
      onCancel={onCancel}
      footer={
        <Space>
          <Button onClick={onCancel}>Cancel</Button>
          <Button type="primary" loading={loading} onClick={handleSubmit}>
            {mode === "add" ? "Register" : "Update"}
          </Button>
        </Space>
      }
      width={500}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        style={{ marginTop: 16 }}
      >
        <Form.Item
          name="deviceName"
          label="Device Name"
          rules={[{ required: true, message: "Please enter device name" }]}
        >
          <Input placeholder="e.g., Main Entrance Kiosk" />
        </Form.Item>

        <Form.Item
          name="deviceUsername"
          label="Device Username"
          rules={[
            { required: true, message: "Please enter a username" },
            { min: 3, message: "Username must be at least 3 characters" },
          ]}
        >
          <Input
            placeholder="e.g., kiosk_01"
            disabled={mode === "edit"}
          />
        </Form.Item>

        {mode === "add" && (
          <>
            <Form.Item
              name="password"
              label="Password"
              rules={[
                { required: true, message: "Please enter a password" },
                { min: 8, message: "Password must be at least 8 characters" },
              ]}
            >
              <Input.Password
                placeholder="Strong password"
                iconRender={(visible) =>
                  visible ? <EyeTwoTone /> : <EyeInvisibleOutlined />
                }
              />
            </Form.Item>

            <Form.Item
              name="pin"
              label="Admin PIN"
              rules={[
                { required: true, message: "Please enter a PIN" },
                { len: 4, message: "PIN must be exactly 4 digits" },
                {
                  pattern: /^\d{4}$/,
                  message: "PIN must contain only digits",
                },
              ]}
            >
              <Input.Password
                placeholder="4-digit PIN"
                maxLength={4}
                iconRender={(visible) =>
                  visible ? <EyeTwoTone /> : <EyeInvisibleOutlined />
                }
              />
            </Form.Item>
          </>
        )}

        <Form.Item
          name="branchId"
          label="Branch"
        >
          <Select
            placeholder="Select branch"
            allowClear
            showSearch
            filterOption={(input, option) =>
              (option?.children as unknown as string)?.toLowerCase().includes(input.toLowerCase()) ?? false
            }
          >
            {branches.map((branch: any) => (
              <Option key={branch.branchId} value={branch.branchId}>
                {branch.branchName}
              </Option>
            ))}
          </Select>
        </Form.Item>

        {mode === "edit" && device && (
          <Text type="secondary" style={{ display: "block", marginTop: 8 }}>
            Use "Reset Password" from the device list to change credentials.
          </Text>
        )}
      </Form>
    </Modal>
  );
};

export default AddEditDevice;
