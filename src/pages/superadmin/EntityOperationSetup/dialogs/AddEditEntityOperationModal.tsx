import React, { useEffect, useState } from "react";
import { Modal, Form, Select, Button, Space } from "antd";
import { SaveOutlined, CloseOutlined } from "@ant-design/icons";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { EntityOperation } from "../panels/EntityOperationPanel";
import { useAuth } from "../../../../route/AppContext";

interface EntityOperationModalProps {
  open: boolean;
  onCancel: () => void;
  onSave: () => void;
  mode: "add";
  entityOperationData?: EntityOperation | null;
}

const AddEditEntityOperationModal: React.FC<EntityOperationModalProps> = ({
  open,
  onCancel,
  onSave,
  mode
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [dropdownData, setDropdownData] = useState<{ entities: any[]; operations: any[] }>({
    entities: [],
    operations: [],
  });
  const [existingMappings, setExistingMappings] = useState<any[]>([]);
  const { user } = useAuth();
  const selectedEntityId = Form.useWatch("entityId", form);

  // Fetch entities, operations & existing mappings for duplicate prevention
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [entityRes, operationRes, mappingRes] = await Promise.all([
          superAdmin.getAllEntities(),
          superAdmin.getAllOperationsList(),
          superAdmin.getAllEntityOperationsList(),
        ]);

        setDropdownData({
          entities: (entityRes && entityRes.status)
            ? (Array.isArray(entityRes.data) ? entityRes.data : [])
            : [],
          operations: operationRes?.status
            ? (operationRes.data?.result || operationRes.data || [])
            : [],
        });

        const mappings = (mappingRes && mappingRes.status && Array.isArray(mappingRes.data))
          ? mappingRes.data
          : (Array.isArray(mappingRes) ? mappingRes : []);
        setExistingMappings(mappings);
      } catch (err) {
        console.error("Failed to fetch dropdown data", err);
        toastService.error("Failed to load dropdown options");
      }
    };

    if (open && mode === "add") fetchData();
  }, [open, mode]);

  const handleSave = async () => {
    try {
      setLoading(true);
      const values = await form.validateFields();

      if (mode === "add") {
        const isDuplicate = existingMappings.some(
          (m: any) => m.entityId === values.entityId && m.operationId === values.operationId
        );
        if (isDuplicate) {
          toastService.error("This entity and operation mapping already exists");
          setLoading(false);
          return;
        }

        const response = await superAdmin.insertEntityOperation({
          entityId: values.entityId,
          operationId: values.operationId,
          status: values.status,
          createdBy: user?.user_id ?? 0,
        });

        if (response.status) {
          toastService.success(response.message || "Entity Operation added successfully!");
          form.resetFields();
          onSave();
          onCancel();
        } else {
          toastService.error(response.errmessage || "Failed to add entity operation");
        }
      }
    } catch (error: any) {
      console.error("Save failed:", error);
      const msg = typeof error === 'string'
        ? error
        : (error.response?.data?.message || error.message || "Failed to save entity operation");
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
      title={mode === "add" ? "Add New Entity Operation" : ""}
      open={open}
      onCancel={handleCancel}
      maskClosable={false}
      width={500}
      footer={
        <Space>
          <Button icon={<CloseOutlined />} onClick={handleCancel}>
            Cancel
          </Button>
          {mode === "add" && (
            <Button
              type="primary"
              icon={<SaveOutlined />}
              onClick={handleSave}
              loading={loading}
            >
              Add Entity Operation
            </Button>
          )}
        </Space>
      }
    >
      {mode === "add" && (
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          style={{ marginTop: 24 }}
        >
          <Form.Item
            label="Entity"
            name="entityId"
            rules={[{ required: true, message: "Please select entity" }]}
          >
            <Select
              placeholder="Select entity"
              size="large"
              showSearch
              optionFilterProp="children"
              onChange={() => {
                if (form.getFieldValue("operationId")) {
                  form.validateFields(["operationId"]);
                }
              }}
            >
              {dropdownData.entities.map((e) => (
                <Select.Option key={e.entityId} value={e.entityId}>
                  {e.entityName}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label="Operation"
            name="operationId"
            dependencies={["entityId"]}
            validateTrigger={["onChange", "onBlur"]}
            rules={[
              { required: true, message: "Please select operation" },
              {
                validator: (_, value) => {
                  const entId = form.getFieldValue("entityId");
                  if (entId && value) {
                    const isDup = existingMappings.some(
                      (m: any) => m.entityId === entId && m.operationId === value
                    );
                    if (isDup) {
                      return Promise.reject(new Error("This entity and operation combination is already mapped"));
                    }
                  }
                  return Promise.resolve();
                }
              }
            ]}
          >
            <Select placeholder="Select operation" size="large" showSearch optionFilterProp="children">
              {dropdownData.operations.map((o) => {
                const isMapped = selectedEntityId && existingMappings.some(
                  (m: any) => m.entityId === selectedEntityId && m.operationId === o.operationId
                );
                return (
                  <Select.Option key={o.operationId} value={o.operationId} disabled={isMapped}>
                    {o.operationName} {isMapped ? "(Already Mapped)" : ""}
                  </Select.Option>
                );
              })}
            </Select>
          </Form.Item>

          <Form.Item
            label="Status"
            name="status"
            initialValue={1}
            rules={[{ required: true, message: "Please select status" }]}
          >
            <Select placeholder="Select status" size="large" showSearch optionFilterProp="children">
              <Select.Option value={1}>Active</Select.Option>
              <Select.Option value={0}>Inactive</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      )}
    </Modal>
  );
};

export default AddEditEntityOperationModal;
