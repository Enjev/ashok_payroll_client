/*

import React, { useEffect, useState } from "react";
import { Modal, Form, Input, Select, Button, Space } from "antd";
import { SaveOutlined, CloseOutlined } from "@ant-design/icons";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";

interface AccessRoleData {
  accessRoleId?: number;
  accessRoleName: string;
  roleId: number;
  roleName?: string;
  status: number;
}

interface AccessRoleModalProps {
  open: boolean;
  onCancel: () => void;
  onSave: () => void;
  roleData?: AccessRoleData | null;
  mode: "add" | "edit";
}

interface RoleOption {
  roleId: number;
  roleCode: string;
  roleDescription?: string;
}

const AddEditAccessRoleModal: React.FC<AccessRoleModalProps> = ({
  open,
  onCancel,
  onSave,
  roleData,
  mode,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [loadingRoles, setLoadingRoles] = useState(false);

  // Load roles for dropdown when modal opens
  useEffect(() => {
    if (open) {
      fetchRoles();
      if (mode === "edit" && roleData) {
        form.setFieldsValue({
          accessRoleName: roleData.accessRoleName,
          roleId: roleData.roleId,
          status: roleData.status,
        });
      } else {
        form.resetFields();
      }
    }
  }, [open, mode, roleData, form]);

  const fetchRoles = async () => {
    setLoadingRoles(true);
    try {
      const response = await superAdmin.getRoles();
      // Backend returns { status: "success", data: [...] }
      const data = Array.isArray(response?.data) ? response.data : response?.data?.data;
      if (Array.isArray(data)) {
        const mapped = data.map((r: any) => ({
          roleId: r.roleId,
          roleCode: r.roleCode,
          roleDescription: r.roleDescription || r.roleCode,
        }));
        setRoles(mapped);
      }
    } catch (err) {
      toastService.error("Failed to load roles");
    } finally {
      setLoadingRoles(false);
    }
  };

  const handleSave = async () => {
    try {
      setLoading(true);
      const values = await form.validateFields();

      if (mode === "add") {
        const response = await superAdmin.insertAccessRole({
          accessRoleName: values.accessRoleName,
          roleId: values.roleId,
          status: values.status,
        });

        if (response.status) {
          toastService.success(response.message || "Access Role added successfully!");
          form.resetFields();
          onSave();
          onCancel();
        } else {
          toastService.error(response.errmessage || "Failed to add access role");
        }
      } 
    } catch (error: any) {
      console.error("Save failed:", error);
      toastService.error("Failed to save access role");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onCancel();
  };

  return (
    <Modal
      title={mode === "add" ? "Add Access Role" : "Edit Access Role"}
      open={open}
      onCancel={handleCancel}
      width={500}
      footer={
        <Space>
          <Button icon={<CloseOutlined />} onClick={handleCancel}>
            Cancel
          </Button>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            onClick={handleSave}
            loading={loading}
          >
            {mode === "add" ? "Add Access Role" : "Save Changes"}
          </Button>
        </Space>
      }
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        style={{ marginTop: 24 }}
      >
        <Form.Item
          label="Access Role Name"
          name="accessRoleName"
          rules={[
            { required: true, message: "Please enter access role name" },
            { min: 2, message: "Name must be at least 2 characters" },
            { max: 50, message: "Name cannot exceed 50 characters" },
          ]}
        >
          <Input placeholder="Enter access role name" size="large" />
        </Form.Item>

        
        <Form.Item
          label="Status"
          name="status"
          rules={[{ required: true, message: "Please select status" }]}
        >
          <Select placeholder="Select status" size="large">
            <Select.Option value={1}>Active</Select.Option>
            <Select.Option value={0}>Inactive</Select.Option>
          </Select>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AddEditAccessRoleModal;

*/

import React, { useEffect, useState } from "react";
import { Modal, Form, Input, Select, Button, Space } from "antd";
import { SaveOutlined, CloseOutlined } from "@ant-design/icons";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";

interface AccessRoleData {
  accessRoleId?: number;
  accessRoleName: string;
  roleId: number;
  roleName?: string;
  status: number;
}

interface AccessRoleModalProps {
  open: boolean;
  onCancel: () => void;
  onSave: () => void;
  roleData?: AccessRoleData | null;
  mode: "add" | "edit";
}

interface RoleOption {
  roleId: number;
  roleCode: string;
  roleDescription?: string;
}

const AddEditAccessRoleModal: React.FC<AccessRoleModalProps> = ({
  open,
  onCancel,
  onSave,
  roleData,
  mode,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [loadingRoles, setLoadingRoles] = useState(false);

  useEffect(() => {
    if (open) {
      fetchRoles();
      if (mode === "edit" && roleData) {
        form.setFieldsValue({
          accessRoleName: roleData.accessRoleName,
          roleId: roleData.roleId,
          status: roleData.status,
        });
      } else {
        form.resetFields();
      }
    }
  }, [open, mode, roleData, form]);

  const fetchRoles = async () => {
    setLoadingRoles(true);
    try {
      const response = await superAdmin.getRoles();
      const data = Array.isArray(response?.data) ? response.data : response?.data?.data;
      if (Array.isArray(data)) {
        const mapped = data
          .filter((r: any) => r.roleCode === "SUPER_ADMIN" || r.roleCode === "ADMIN")
          .map((r: any) => ({
            roleId: r.roleId,
            roleCode: r.roleCode,
            roleDescription: r.roleDescription || r.roleCode,
            roleType: r.roleType,
          }));
        setRoles(mapped);
      }
    } catch (err) {
      toastService.error("Failed to load roles");
    } finally {
      setLoadingRoles(false);
    }
  };

  const handleSave = async () => {
    try {
      setLoading(true);
      const values = await form.validateFields();

      let response;
      if (mode === "add") {
        response = await superAdmin.insertAccessRole({
          accessRoleName: values.accessRoleName,
          roleId: values.roleId,
          status: values.status,
        });
      } else if (mode === "edit" && roleData && roleData.accessRoleId) {
        response = await superAdmin.updateAccessRole({
          accessRoleId: roleData.accessRoleId,
          accessRoleName: values.accessRoleName,
          roleId: values.roleId,
          status: values.status,
        });
      }

      if (response?.status) {
        toastService.success(
          mode === "add"
            ? "Access Role added successfully!"
            : "Access Role updated successfully!"
        );
        form.resetFields();
        onSave();
        onCancel();
      } else {
        toastService.error(response?.errmessage || "Failed to save access role");
      }
    } catch (error: any) {
      console.error("Save failed:", error);
      toastService.error("Failed to save access role");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onCancel();
  };

  return (
    <Modal
      title={mode === "add" ? "Add Access Role" : "Edit Access Role"}
      open={open}
      onCancel={handleCancel}
      maskClosable={false}
      width={500}
      footer={
        <Space>
          <Button icon={<CloseOutlined />} onClick={handleCancel}>
            Cancel
          </Button>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            onClick={handleSave}
            loading={loading}
          >
            {mode === "add" ? "Add Access Role" : "Save Changes"}
          </Button>
        </Space>
      }
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        style={{ marginTop: 24 }}
      >
        <Form.Item
          label="Access Role Name"
          name="accessRoleName"
          rules={[
            { required: true, message: "Please enter access role name" },
            { min: 2, message: "Name must be at least 2 characters" },
            { max: 100, message: "Name cannot exceed 100 characters" },
          ]}
        >
          <Input placeholder="Enter access role name" size="large" />
        </Form.Item>

        <Form.Item
          label="Role"
          name="roleId"
          rules={[{ required: true, message: "Please select a role" }]}
        >
          <Select
            placeholder="Select a role"
            size="large"
            loading={loadingRoles}
            showSearch
            filterOption={(input, option) =>
              String(option?.label ?? "")
                .toLowerCase()
                .includes(input.toLowerCase())
            }
            options={roles.map((role: any) => ({
              value: role.roleId,
              label: `${role.roleCode}${role.roleDescription ? ` - ${role.roleDescription}` : ""} ${role.roleType ? `(${role.roleType})` : ""}`,
            }))}
          />
        </Form.Item>

        <Form.Item
          label="Status"
          name="status"
          rules={[{ required: true, message: "Please select status" }]}
        >
          <Select placeholder="Select status" size="large" showSearch optionFilterProp="children">
            <Select.Option value={1}>Active</Select.Option>
            <Select.Option value={0}>Inactive</Select.Option>
          </Select>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AddEditAccessRoleModal;
