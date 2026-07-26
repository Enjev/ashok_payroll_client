import React, { useState, useEffect } from "react";
import { Modal, Input, Form } from "antd";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import "./AddKycTypeModal.css";

interface AddKycTypeModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: (data: { id: number; name: string }) => void;
}

/**
 * Modal for adding KYC Type
 * Same pattern as divisions, departments, designations in AddEmployeeModal
 * 
 * Simple lookup - just enter name and save
 */
const AddKycTypeModal: React.FC<AddKycTypeModalProps> = ({
  open,
  onCancel,
  onSuccess
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      form.resetFields();
    }
  }, [open, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      if (!values.name || !values.name.trim()) {
        toastService.error("Please enter a KYC type name");
        return;
      }

      setLoading(true);

      // Call API to create common lookup
      const response = await superAdmin.createCommonLookup({
        categoryCode: 'KYC_TYPE',
        lookupValue: values.name.trim(),
        isActive: true
      });

      if (response && response.status === "success") {
        toastService.success('KYC type added successfully');

        const newRecord = {
          id: response.data.lookupId,
          name: response.data.lookupValue
        };

        onSuccess(newRecord);
        form.resetFields();
        onCancel();
      } else {
        toastService.error(response?.message || "Failed to add KYC type");
      }
    } catch (error: any) {
      if (error.errorFields) {
        return;
      }
      toastService.error(error?.message || "Failed to add KYC type");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="Add New KYC Type"
      open={open}
      onCancel={onCancel}
      onOk={handleSubmit}
      confirmLoading={loading}
      okText="Add"
      cancelText="Cancel"
      width={480}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Form.Item
          name="name"
          label="KYC Type Name"
          rules={[
            { required: true, message: 'Please enter KYC type name' },
            { max: 100, message: 'Name is too long' }
          ]}
        >
          <Input
            placeholder="Enter KYC type (e.g., Aadhaar Card, PAN Card, Passport)"
            autoFocus
          />
        </Form.Item>

        <div className="add-kyc-type-examples">
          <strong>Examples:</strong> Aadhaar Card, PAN Card, Passport, Voter ID, Driving License
        </div>
      </Form>
    </Modal>
  );
};

export default AddKycTypeModal;
