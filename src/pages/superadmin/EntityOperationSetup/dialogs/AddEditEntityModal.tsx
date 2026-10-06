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
  const [existingEntities, setExistingEntities] = useState<any[]>([]);
  const { user } = useAuth();

  useEffect(() => {
    if (open) {
      superAdmin.getAllEntities().then((res: any) => {
        if (res && res.status && Array.isArray(res.data)) {
          setExistingEntities(res.data);
        } else if (Array.isArray(res)) {
          setExistingEntities(res);
        }
      }).catch((err) => {
        console.error("Failed to load existing entities", err);
      });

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

      const trimmedCode = (values.entityCode || "").trim().toLowerCase();
      const trimmedName = (values.entityName || "").trim().toLowerCase();

      const isDuplicateCode = existingEntities.some((e: any) =>
        e.entityCode?.trim().toLowerCase() === trimmedCode &&
        (mode === "edit" ? e.entityId !== entityData?.entityId : true)
      );
      if (isDuplicateCode) {
        toastService.error("An entity with this code already exists");
        setLoading(false);
        return;
      }

      const isDuplicateName = existingEntities.some((e: any) =>
        e.entityName?.trim().toLowerCase() === trimmedName &&
        (mode === "edit" ? e.entityId !== entityData?.entityId : true)
      );
      if (isDuplicateName) {
        toastService.error("An entity with this name already exists");
        setLoading(false);
        return;
      }

      // Common payload structure
      const entityPayload = {
        entityCode: values.entityCode.trim(),
        entityName: values.entityName.trim(),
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
        toastService.error(response?.errmessage || response?.message || (mode === "add" ? "Failed to add Entity" : "Failed to update Entity"));
      }
    } catch (error: any) {
      console.error("Save failed:", error);
      const msg = typeof error === 'string'
        ? error
        : (error.response?.data?.message || error.message || "Failed to save Entity");
      toastService.error(msg);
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
            {
              validator: (_, value) => {
                if (!value) return Promise.resolve();
                const trimmed = value.trim().toLowerCase();
                const duplicate = existingEntities.find((e: any) =>
                  e.entityCode?.trim().toLowerCase() === trimmed &&
                  (mode === "edit" ? e.entityId !== entityData?.entityId : true)
                );
                if (duplicate) {
                  return Promise.reject(new Error("Entity code already exists"));
                }
                return Promise.resolve();
              }
            }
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
            {
              validator: (_, value) => {
                if (!value) return Promise.resolve();
                const trimmed = value.trim().toLowerCase();
                const duplicate = existingEntities.find((e: any) =>
                  e.entityName?.trim().toLowerCase() === trimmed &&
                  (mode === "edit" ? e.entityId !== entityData?.entityId : true)
                );
                if (duplicate) {
                  return Promise.reject(new Error("Entity name already exists"));
                }
                return Promise.resolve();
              }
            }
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
