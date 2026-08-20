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
  deviceNo?: number;
  deviceName: string;
  deviceType?: "IN" | "OUT" | "IN_AND_OUT";
  esslSerial?: string;
  deviceUsername: string;
  locationId?: number;
  branchId?: number;
  branchName?: string;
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
        deviceNo: device.deviceNo,
        deviceName: device.deviceName,
        deviceType: device.deviceType || "IN_AND_OUT",
        esslSerial: device.esslSerial,
        deviceUsername: device.deviceUsername,
        branchId: device.branchId,
        locationId: device.locationId,
      });
    } else if (open && mode === "add") {
      form.resetFields();
      form.setFieldsValue({
        deviceType: "IN_AND_OUT",
      });
    }
    if (open) {
      fetchBranches();
    }
  }, [open, mode, device]);

  const fetchBranches = async () => {
    try {
      const response = await superAdmin.getActiveBranches();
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
          deviceNo: values.deviceNo ? Number(values.deviceNo) : undefined,
          deviceName: values.deviceName,
          deviceType: values.deviceType,
          esslSerial: values.esslSerial,
          deviceUsername: values.deviceUsername,
          password: values.password,
          pin: values.pin,
          branchId: values.branchId,
          locationId: values.locationId,
        });
        toastService.success("Device registered successfully");
      } else if (mode === "edit" && device) {
        await deviceService.updateDevice(device.deviceId, {
          deviceNo: values.deviceNo ? Number(values.deviceNo) : undefined,
          deviceName: values.deviceName,
          deviceType: values.deviceType,
          esslSerial: values.esslSerial,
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
        <Space direction="horizontal" style={{ display: "flex", width: "100%" }} size="middle">
          <Form.Item
            name="deviceNo"
            label="Device No (eSSL ID)"
            style={{ flex: 1 }}
            rules={[{ required: false }]}
          >
            <Input type="number" placeholder="e.g. 6, 8, 9, 10" />
          </Form.Item>

          <Form.Item
            name="deviceType"
            label="Punch Type / Direction"
            style={{ flex: 1 }}
            rules={[{ required: true, message: "Please select device type" }]}
            initialValue="IN_AND_OUT"
          >
            <Select placeholder="Select device type">
              <Option value="IN">IN (In Punch Only)</Option>
              <Option value="OUT">OUT (Out Punch Only)</Option>
              <Option value="IN_AND_OUT">IN & OUT (Both)</Option>
            </Select>
          </Form.Item>
        </Space>

        <Form.Item
          name="deviceName"
          label="Device Name"
          rules={[{ required: true, message: "Please enter device name" }]}
        >
          <Input placeholder="e.g., In-Spinning-1, Out-Spinning" />
        </Form.Item>

        <Form.Item
          name="esslSerial"
          label="eSSL Hardware Serial Number"
          rules={[{ required: false }]}
        >
          <Input placeholder="e.g., PGG2242200842, BRM9203461926" />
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
            placeholder="e.g., in_spinning_1"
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
                { len: 6, message: "PIN must be exactly 6 digits" },
                {
                  pattern: /^\d{6}$/,
                  message: "PIN must contain only digits",
                },
              ]}
            >
              <Input.Password
                placeholder="6-digit PIN"
                maxLength={6}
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
