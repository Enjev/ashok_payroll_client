import React, { useState, useEffect } from "react";
import {
  Modal,
  Form,
  Input,
  Select,
  Button,
  Space,
} from "antd";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import "./addoperation.css";
import { AuthProvider, useAuth } from "../../../../route/AppContext";

const { Option } = Select;

interface OperationData {
  operationId?: number;
  operationName: string;
  status: 0 | 1; // 0 = Inactive, 1 = Active
  createdBy?: string;
  updatedBy?: string;
}

interface AddEditOperationModalProps {
  open: boolean;
  onCancel: () => void;
  onSave: () => void;
  operationData: OperationData | null;
  mode: "add" | "edit";
}

const AddEditOperationModal: React.FC<AddEditOperationModalProps> = ({
  open,
  onCancel,
  onSave,
  operationData,
  mode,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  useEffect(() => {
    if (open) {
      if (mode === "edit" && operationData) {
        form.setFieldsValue({
          operationName: operationData.operationName,
          status: operationData.status === 1 ? "Active" : "Inactive",
        });
      } else {
        form.resetFields();
      }
    }
  }, [open, mode, operationData, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      const operationPayload = {
        operationId: operationData?.operationId,
        operationName: values.operationName,
        status: values.status === "Active" ? 1 : 0,
        ...(mode === "add" && { createdBy: user?.user_id }),
        ...(mode === "edit" && { updatedBy: user?.user_id }),
      };

      let response;
      if (mode === "add") {
        response = await superAdmin.insertOperation(operationPayload);
      } else {
        response = await superAdmin.updateOperation({
          ...operationPayload,
          //operationId: operationData?.operationId,
        });
      }

      if (response.status) {
        toastService.success(
          mode === "add"
            ? "Operation added successfully"
            : "Operation updated successfully"
        );
        onSave();
        onCancel();
      } else {
        toastService.error(response.errmessage || "Operation save failed");
      }
    } catch (error: any) {
      if (error.errorFields) {
        // Form validation error
        return;
      }
      toastService.error(error?.message || "Operation save failed");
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
      title={mode === "add" ? "Add New Operation" : "Edit Operation"}
      open={open}
      onCancel={handleCancel}
      maskClosable={false}
      footer={null}
      width={500}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{
          status: "Active",
        }}
      >
        <Form.Item
          name="operationName"
          label="Operation Name"
          validateTrigger={["onChange", "onBlur"]}
          rules={[
            { required: true, message: "Please enter operation name" },
            { min: 2, message: "Operation name must be at least 2 characters" },
            { max: 200, message: "Operation name must not exceed 200 characters" },
          ]}
        >
          <Input placeholder="Enter operation name" />
        </Form.Item>

        <Form.Item
          name="status"
          label="Status"
          rules={[{ required: true, message: "Please select status" }]}
        >
          <Select placeholder="Select status" showSearch optionFilterProp="children">
            <Option value="Active">Active</Option>
            <Option value="Inactive">Inactive</Option>
          </Select>
        </Form.Item>

        <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
          <Space>
            <Button onClick={handleCancel}>Cancel</Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
            >
              {mode === "add" ? "Add Operation" : "Update Operation"}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AddEditOperationModal;
