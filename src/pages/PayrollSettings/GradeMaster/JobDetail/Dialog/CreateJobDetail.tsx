import React, { useEffect, useState } from "react";
import { Form, Input, Modal, Button, Select } from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import { toProperCase } from "../../../../../utils/stringUtils";

export interface JobDetailData {
  id?: number;
  jobDetailName: string;
  status?: number;
}

interface CreateJobDetailProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: (data: JobDetailData) => void;
  editData: JobDetailData | null;
}

const CreateJobDetail: React.FC<CreateJobDetailProps> = ({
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
          jobDetailName: editData.jobDetailName,
          status: editData.status,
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
        jobDetailName: values.jobDetailName,
        isActive: editData && values.status !== undefined ? values.status : 1,
      };

      if (editData && editData.id) {
        const response = await superAdmin.updateJobDetail(editData.id, payload);
        toastService.success("Job Description updated successfully");
        onSuccess({ ...response, status: response.isActive });
      } else {
        const response = await superAdmin.createJobDetail(payload);
        toastService.success("Job Description added successfully");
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
      title={editData ? "Edit Job Description" : "Add Job Description"}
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
          label="Job Description"
          name="jobDetailName"
          rules={[{ required: true, message: "Please enter Job Description name" }]}
          normalize={toProperCase}
        >
          <Input placeholder="Enter Job Description name" />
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

export default CreateJobDetail;
