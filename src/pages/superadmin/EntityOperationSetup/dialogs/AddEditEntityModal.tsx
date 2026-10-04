import React, { useEffect, useState } from "react";
import { Modal, Form, Input, Select, Button, Space } from "antd";
import { SaveOutlined, CloseOutlined } from "@ant-design/icons";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { useAuth } from "../../../../route/AppContext";

interface EntityData {
  entityId?: number; // Changed from id to entityId to match backend
  entityName: string;
  status: 0 | 1; // 0 = Inactive, 1 = Active
  createdAt?: string;
  updatedAt?: string;
}

interface EntityModalProps {
  open: boolean;
  onCancel: () => void;
  onSave: () => void;
  entityData?: EntityData | null;
  mode: "add" | "edit";
}

const AddEditEntityModal: React.FC<EntityModalProps> = ({
  open,
  onCancel,
  onSave,
  entityData,
  mode,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    if (open) {
      if (mode === "edit" && entityData) {
        form.setFieldsValue({
          entityCode: (entityData as any).entityCode || '', // Map entityCode
          entityName: entityData.entityName,
          status: entityData.status,
        });
      } else {
        form.resetFields();
      }
    }
  }, [open, mode, entityData, form]);

  const handleSave = async () => {
    try {
      setLoading(true);
      const values = await form.validateFields();

      // Common payload structure
      const entityPayload = {
        entityCode: values.entityCode,
        entityName: values.entityName,
        isActive: values.status === 1, // Map 1/0 to boolean
      };

      let response;
      if (mode === "add") {
        response = await superAdmin.insertEntity(entityPayload);
      } else {
        if (!entityData?.entityId) return;
        response = await superAdmin.updateEntity(entityData.entityId, entityPayload);
      }

      if (response && response.status) {
        toastService.success(response.message || (mode === "add" ? "Entity added successfully!" : "Entity updated successfully!"));
        form.resetFields();
        onSave(); // Trigger refresh in parent
        onCancel(); // Close modal
      } else {
        toastService.error(response?.errmessage || (mode === "add" ? "Failed to add Entity" : "Failed to update Entity"));
      }
    } catch (error: any) {
      console.error("Save failed:", error);
      toastService.error("Failed to save Entity");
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
      title={mode === "add" ? "Add New Entity" : "Edit Entity"}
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
            {mode === "add" ? "Add Entity" : "Save Changes"}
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
          label="Entity Code"
          name="entityCode"
          validateTrigger={["onChange", "onBlur"]}
          rules={[
            { required: true, message: "Please enter entity code" },
            { max: 100, message: "Entity code cannot exceed 100 characters" },
          ]}
        >
          <Input placeholder="Enter entity code" size="large" disabled={mode === "edit"} />
        </Form.Item>

        <Form.Item
          label="Entity Name"
          name="entityName"
          validateTrigger={["onChange", "onBlur"]}
          rules={[
            { required: true, message: "Please enter entity name" },
            { min: 2, message: "Entity name must be at least 2 characters" },
            { max: 200, message: "Entity name cannot exceed 200 characters" },
          ]}
        >
          <Input placeholder="Enter entity name" size="large" />
        </Form.Item>

        <Form.Item
          label="Status"
          name="status"
          rules={[{ required: true, message: "Please select status" }]}
        >
          <Select placeholder="Select status" showSearch optionFilterProp="children">
            <Select.Option value={1}>Active</Select.Option>
            <Select.Option value={0}>Inactive</Select.Option>
          </Select>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AddEditEntityModal;
