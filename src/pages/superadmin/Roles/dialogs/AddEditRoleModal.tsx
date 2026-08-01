import React, { useEffect, useState } from "react";
import { Modal, Form, Input, Select, Button, Space, Row, Col } from "antd";
import { SaveOutlined, CloseOutlined } from "@ant-design/icons";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import "./AddEditRoleModal.css";

export interface RoleData {
  roleId?: number;
  roleCode: string;
  roleDisplayName: string;
  roleDescription?: string;
  isActive?: boolean;
  roleType?: string;
}

interface RoleModalProps {
  open: boolean;
  onCancel: () => void;
  onSave: () => void; // Changed to just trigger refresh
  roleData?: RoleData | null;
  mode: "add" | "edit";
}

const AddEditRoleModal: React.FC<RoleModalProps> = ({
  open,
  onCancel,
  onSave,
  roleData,
  mode,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {

      if (mode === "edit" && roleData) {
        form.setFieldsValue({
          roleCode: roleData.roleCode,
          roleDisplayName: roleData.roleDisplayName,
          roleDescription: roleData.roleDescription,
          isActive: roleData.isActive ?? true,
          roleType: roleData.roleType,
        });
      } else {
        form.resetFields();
        form.setFieldsValue({ isActive: true });
      }
    }
  }, [open, mode, roleData, form]);

  const handleSave = async () => {
    try {
      setLoading(true);
      const values = await form.validateFields();

      const payload = {
        roleCode: values.roleCode,
        roleDisplayName: values.roleDisplayName,
        roleDescription: values.roleDescription,
        isActive: values.isActive,
        roleType: values.roleType,
      };

      if (mode === "add") {
        const response = await superAdmin.createRole(payload);

        if (response.status) {
          toastService.success(response.message || "Role added successfully!");
          form.resetFields();
          onSave(); // Trigger refresh in parent
          onCancel(); // Close modal
        } else {
          toastService.error(response.errmessage || "Failed to add role");
        }
      } else {
        const response = await superAdmin.updateRole(roleData?.roleId || 0, payload);

        if (response.status) {
          toastService.success(response.message || "Role updated successfully!");
          form.resetFields();
          onSave(); // Trigger refresh in parent
          onCancel(); // Close modal
        } else {
          toastService.error(response.errmessage || "Failed to update role");
        }
      }
    } catch (error: any) {
      console.error("Save failed:", error);
      toastService.error("Failed to save role");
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
      title={mode === "add" ? "Add New Role" : "Edit Role"}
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
            {mode === "add" ? "Add Role" : "Save Changes"}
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
          label="Role Code"
          name="roleCode"
          rules={[
            { required: true, message: "Please enter role code" },
            { min: 2, message: "Role code must be at least 2 characters" },
            { max: 50, message: "Role code cannot exceed 50 characters" },
          ]}
        >
          <Input placeholder="Enter role code" size="large" />
        </Form.Item>

        <Row gutter={16}>
          <Col span={14}>
            <Form.Item
              label="Role Display Name"
              name="roleDisplayName"
              rules={[
                { required: true, message: "Please enter role display name" },
                { max: 100, message: "Display name cannot exceed 100 characters" },
              ]}
            >
              <Input placeholder="Enter role display name" size="large" />
            </Form.Item>
          </Col>
          <Col span={10}>
            <Form.Item
              label="Role Type"
              name="roleType"
              rules={[{ required: true, message: "Please select role type" }]}
            >
              <Select
                placeholder="Select type"
                size="large"
                options={[
                  { label: "Super Admin", value: "SUPER_ADMIN" },
                  { label: "Admin", value: "ADMIN" },
                  { label: "Client Admin", value: "CLIENT_ADMIN" },
                ]}
              />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item label="Description" name="roleDescription">
          <Input.TextArea placeholder="Enter role description" rows={3} />
        </Form.Item>

        <Form.Item
          label="Status"
          name="isActive"
          initialValue={true}
          rules={[{ required: true, message: "Please select status" }]}
        >
          <Select
            placeholder="Select status"
            size="large"
            showSearch
            optionFilterProp="children"
            options={[
              { label: "Active", value: true },
              { label: "Inactive", value: false },
            ]}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AddEditRoleModal;
