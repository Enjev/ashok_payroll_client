import React, { useEffect, useState } from "react";
import { Form, Input, Modal, Button, Select } from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";

export interface WorkCapacityData {
  capacityId?: number;
  capacityName: string;
  machineCount?: number;
  status?: number;
}

interface CreateWorkCapacityProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: (data: WorkCapacityData) => void;
  editData: WorkCapacityData | null;
}

const CreateWorkCapacity: React.FC<CreateWorkCapacityProps> = ({
  open,
  onCancel,
  onSuccess,
  editData,
}) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      if (editData) {
        form.setFieldsValue({
          capacityName: editData.capacityName,
          machineCount: editData.machineCount,
        });
      } else {
        form.resetFields();
      }
    }
  }, [open, editData, form]);

  const handleFinish = async (values: any) => {
    setSubmitting(true);
    try {
      const payload = {
        capacityName: values.capacityName,
        machineCount: values.machineCount,
        isActive: editData && values.status !== undefined ? values.status : 1,
      };

      if (editData && editData.capacityId) {
        const response = await superAdmin.updateWorkCapacity(editData.capacityId, payload);
        toastService.success("Work Capacity updated successfully");
        onSuccess({ ...response, status: response.isActive });
      } else {
        const response = await superAdmin.createWorkCapacity(payload);
        toastService.success("Work Capacity added successfully");
        onSuccess({ ...response, status: response.isActive });
      }
    } catch (error: any) {
      toastService.error(error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={editData ? "Edit Work Capacity" : "Add Work Capacity"}
      open={open}
      onCancel={onCancel}
      footer={null}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        initialValues={{ status: 1 }}
      >
        <Form.Item
          label="Work Capacity"
          name="capacityName"
          rules={[{ required: true, message: "Please enter Work Capacity name" }]}
        >
          <Input placeholder="Enter Work Capacity name" />
        </Form.Item>

        <Form.Item
          label="Machine Count"
          name="machineCount"
          rules={[{ required: true, message: "Please enter machine count numeric value" }]}
        >
          <Input type="number" placeholder="Enter number of machines" />
        </Form.Item>

        {editData && (
          <Form.Item
            label="Status"
            name="status"
            rules={[{ required: true, message: "Please select status" }]}
          >
            <Select>
              <Select.Option value={1}>Active</Select.Option>
              <Select.Option value={0}>Inactive</Select.Option>
            </Select>
          </Form.Item>
        )}

        <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
          <Button onClick={onCancel} style={{ marginRight: 8 }}>
            Cancel
          </Button>
          <Button type="primary" htmlType="submit" loading={submitting}>
            {editData ? "Update" : "Save"}
          </Button>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default CreateWorkCapacity;
