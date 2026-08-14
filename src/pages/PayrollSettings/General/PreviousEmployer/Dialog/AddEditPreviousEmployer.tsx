import React, { useState, useEffect } from "react";
import { toProperCase } from "../../../../../utils/stringUtils";
import {
  Modal,
  Form,
  Input,
  Select,
  Button,
  Space,
} from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";

const { Option } = Select;

export interface PreviousEmployerData {
  employerId?: number;
  employerName: string;
  status: number; // 1 for active, 0 for inactive
}

interface AddEditPreviousEmployerProps {
  open: boolean;
  onCancel: () => void;
  onSave: () => void;
  employerData: PreviousEmployerData | null;
  mode?: "add" | "edit";
}

const AddEditPreviousEmployer: React.FC<AddEditPreviousEmployerProps> = ({
  open,
  onCancel,
  onSave,
  employerData,
  mode = "add",
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      if (mode === "edit" && employerData) {
        form.setFieldsValue({
          employerName: employerData.employerName,
          status: employerData.status,
        });
      } else {
        form.resetFields();
        // Default to active for new employers
        form.setFieldsValue({ status: 1 });
      }
    }
  }, [open, mode, employerData, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      const payload = {
        categoryCode: "COMPANY",
        lookupValue: values.employerName,
        isActive: values.status === 1,
      };

      let response;
      if (mode === "add") {
        response = await superAdmin.createCommonLookup(payload);
      } else {
        if (!employerData?.employerId) {
          toastService.error("Employer ID is missing");
          return;
        }
        response = await superAdmin.updateCommonLookup(
          employerData.employerId,
          payload
        );
      }

      if (response.status === "success" || response.data) {
        toastService.success(
          mode === "add"
            ? "Previous employer added successfully"
            : "Previous employer updated successfully"
        );
        onSave();
        onCancel();
      } else {
        toastService.error(response.message || "Employer save failed");
      }
    } catch (error: any) {
      if (error.errorFields) {
        return;
      }
      const errorMessage = error?.response?.data?.message || error?.message || "Employer save failed";
      toastService.error(errorMessage);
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
      title={mode === "add" ? "Add Previous Employer" : "Edit Previous Employer"}
      open={open}
      onCancel={handleCancel}
      footer={null}
      width={500}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
      >
        <Form.Item
          name="employerName"
          label="Company / Employer Name"
          validateTrigger={["onChange", "onBlur"]}
          rules={[
            { required: true, message: "Please enter employer name" },
            { min: 2, message: "Name must be at least 2 characters" },
            { max: 100, message: "Name must not exceed 100 characters" },
          ]}
        
                    normalize={toProperCase}>
          <Input placeholder="Enter previous employer name" />
        </Form.Item>

        <Form.Item
          name="status"
          label="Status"
          rules={[{ required: true, message: "Please select status" }]}
        >
          <Select placeholder="Select Status">
            <Option value={1}>Active</Option>
            <Option value={0}>Inactive</Option>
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
              {mode === "add" ? "Add Employer" : "Update Employer"}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AddEditPreviousEmployer;
