import React, { useEffect, useState } from "react";
import {
  Modal,
  Form,
  Input,
  Select,
  Button,
  Space,
  Typography,
  Segmented,
} from "antd";
import {
  EyeInvisibleOutlined,
  EyeTwoTone,
  ClusterOutlined,
  MobileOutlined,
} from "@ant-design/icons";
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
  androidDeviceId?: string;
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
  const [deviceCategory, setDeviceCategory] = useState<"ESSL" | "MOBILE">("ESSL");

  useEffect(() => {
    if (open && mode === "edit" && device) {
      const isEssl = Boolean(device.esslSerial || device.deviceNo || !device.androidDeviceId);
      setDeviceCategory(isEssl ? "ESSL" : "MOBILE");
      form.setFieldsValue({
        deviceCategory: isEssl ? "ESSL" : "MOBILE",
        deviceNo: device.deviceNo,
        deviceName: device.deviceName,
        deviceType: device.deviceType || "IN_AND_OUT",
        esslSerial: device.esslSerial,
        deviceUsername: device.deviceUsername,
        branchId: device.branchId,
        locationId: device.locationId,
      });
    } else if (open && mode === "add") {
      setDeviceCategory("ESSL");
      form.resetFields();
      form.setFieldsValue({
        deviceCategory: "ESSL",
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

      const isEssl = deviceCategory === "ESSL";
      const finalUsername =
        values.deviceUsername ||
        (isEssl && values.esslSerial
          ? `essl_${values.esslSerial.toLowerCase()}`
          : isEssl && values.deviceNo
          ? `essl_dev_${values.deviceNo}`
          : values.deviceName.toLowerCase().replace(/\s+/g, "_"));

      if (mode === "add") {
        await deviceService.registerDevice({
          deviceNo: isEssl && values.deviceNo ? Number(values.deviceNo) : undefined,
          deviceName: values.deviceName,
          deviceType: isEssl ? values.deviceType : "IN_AND_OUT",
          esslSerial: isEssl ? values.esslSerial : undefined,
          deviceUsername: finalUsername,
          password: isEssl ? undefined : values.password,
          pin: isEssl ? undefined : values.pin,
          branchId: values.branchId,
          locationId: values.locationId,
        });
        toastService.success(
          `${isEssl ? "eSSL Machine" : "Mobile Device"} registered successfully`
        );
      } else if (mode === "edit" && device) {
        await deviceService.updateDevice(device.deviceId, {
          deviceNo: isEssl && values.deviceNo ? Number(values.deviceNo) : undefined,
          deviceName: values.deviceName,
          deviceType: isEssl ? values.deviceType : "IN_AND_OUT",
          esslSerial: isEssl ? values.esslSerial : undefined,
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
      title={
        mode === "add"
          ? deviceCategory === "ESSL"
            ? "Register eSSL Biometric Machine"
            : "Register Mobile / Tablet Kiosk"
          : deviceCategory === "ESSL"
          ? "Edit eSSL Biometric Machine"
          : "Edit Mobile / Tablet Kiosk"
      }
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
      width={520}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        style={{ marginTop: 16 }}
      >
        {mode === "add" && (
          <div style={{ marginBottom: 24 }}>
            <Text strong style={{ display: "block", marginBottom: 8, fontSize: "14px" }}>
              Device Category
            </Text>
            <div style={{ display: "flex", gap: "12px" }}>
              <div
                onClick={() => setDeviceCategory("ESSL")}
                style={{
                  flex: 1,
                  padding: "12px 16px",
                  borderRadius: "8px",
                  cursor: "pointer",
                  textAlign: "center",
                  transition: "all 0.2s ease-in-out",
                  border: deviceCategory === "ESSL" ? "2px solid #1677ff" : "1px solid #d9d9d9",
                  backgroundColor: deviceCategory === "ESSL" ? "#1677ff" : "#fafafa",
                  color: deviceCategory === "ESSL" ? "#ffffff" : "#595959",
                  fontWeight: deviceCategory === "ESSL" ? 600 : 500,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  boxShadow:
                    deviceCategory === "ESSL" ? "0 4px 12px rgba(22, 119, 255, 0.3)" : "none",
                }}
              >
                <ClusterOutlined style={{ fontSize: "16px", color: deviceCategory === "ESSL" ? "#ffffff" : "#8c8c8c" }} />
                <span>eSSL Biometric Machine</span>
              </div>

              <div
                onClick={() => setDeviceCategory("MOBILE")}
                style={{
                  flex: 1,
                  padding: "12px 16px",
                  borderRadius: "8px",
                  cursor: "pointer",
                  textAlign: "center",
                  transition: "all 0.2s ease-in-out",
                  border: deviceCategory === "MOBILE" ? "2px solid #1677ff" : "1px solid #d9d9d9",
                  backgroundColor: deviceCategory === "MOBILE" ? "#1677ff" : "#fafafa",
                  color: deviceCategory === "MOBILE" ? "#ffffff" : "#595959",
                  fontWeight: deviceCategory === "MOBILE" ? 600 : 500,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  boxShadow:
                    deviceCategory === "MOBILE" ? "0 4px 12px rgba(22, 119, 255, 0.3)" : "none",
                }}
              >
                <MobileOutlined style={{ fontSize: "16px", color: deviceCategory === "MOBILE" ? "#ffffff" : "#8c8c8c" }} />
                <span>Mobile / Tablet Kiosk</span>
              </div>
            </div>
          </div>
        )}

        {deviceCategory === "ESSL" ? (
          <>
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
              label="Device / Location Name"
              rules={[{ required: true, message: "Please enter device name" }]}
            >
              <Input placeholder="e.g., Spinning 1, Sizing, Weaving" />
            </Form.Item>

            <Form.Item
              name="esslSerial"
              label="eSSL Hardware Serial Number"
              rules={[{ required: false }]}
            >
              <Input placeholder="e.g., PGG2242200842, BRM9203461926" />
            </Form.Item>
          </>
        ) : (
          <>
            <Form.Item
              name="deviceName"
              label="Device Name"
              rules={[{ required: true, message: "Please enter device name" }]}
            >
              <Input placeholder="e.g., Security Gate Tablet, Front Desk Phone" />
            </Form.Item>

            <Form.Item
              name="deviceUsername"
              label="Device Login Username"
              rules={[
                { required: true, message: "Please enter a username for app login" },
                { min: 3, message: "Username must be at least 3 characters" },
              ]}
            >
              <Input
                placeholder="e.g., gate_tablet_01"
                disabled={mode === "edit"}
              />
            </Form.Item>

            {mode === "add" && (
              <>
                <Form.Item
                  name="password"
                  label="App Login Password"
                  rules={[
                    { required: true, message: "Please enter a password" },
                    { min: 8, message: "Password must be at least 8 characters" },
                  ]}
                >
                  <Input.Password
                    placeholder="Password for tablet login"
                    iconRender={(visible) =>
                      visible ? <EyeTwoTone /> : <EyeInvisibleOutlined />
                    }
                  />
                </Form.Item>

                <Form.Item
                  name="pin"
                  label="Admin PIN (For Kiosk Exit)"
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
                    placeholder="6-digit supervisor PIN"
                    maxLength={6}
                    iconRender={(visible) =>
                      visible ? <EyeTwoTone /> : <EyeInvisibleOutlined />
                    }
                  />
                </Form.Item>
              </>
            )}

            <Form.Item
              name="locationId"
              label="Location / Site ID (Optional)"
            >
              <Input placeholder="e.g., GATE-A, MAIN-OFFICE" />
            </Form.Item>
          </>
        )}

        <Form.Item
          name="branchId"
          label="Branch"
          rules={[{ required: true, message: "Please select a branch" }]}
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

        {mode === "edit" && device && deviceCategory === "MOBILE" && (
          <Text type="secondary" style={{ display: "block", marginTop: 8 }}>
            Use "Reset Password" from the device list to change app credentials.
          </Text>
        )}
      </Form>
    </Modal>
  );
};

export default AddEditDevice;

