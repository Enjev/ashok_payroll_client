import React, { useState, useEffect } from "react";
import { Modal, Input, Select, Form } from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";

interface AddEduNodeModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: (data: { id: number; name: string; parentId?: number }) => void;
  nodeType: 'UNIVERSITY' | 'INSTITUTION';
  universities: Array<{ id: number; name: string }>;
}

/**
 * Modal for adding University or Institution
 * Same pattern as divisions, departments, designations in AddEmployeeModal
 * 
 * Key Logic:
 * - UNIVERSITY: Simple - just enter name
 * - INSTITUTION: Must select parent university first, then enter name
 */
const AddEduNodeModal: React.FC<AddEduNodeModalProps> = ({
  open,
  onCancel,
  onSuccess,
  nodeType,
  universities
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
        toastService.error("Please enter a name");
        return;
      }

      // For INSTITUTION, parent university is required
      if (nodeType === 'INSTITUTION' && !values.parentUniversityId) {
        toastService.error("Please select a parent university");
        return;
      }

      setLoading(true);

      // Call API
      const response = await superAdmin.createEduNode({
        nodeName: values.name.trim(),
        nodeType: nodeType,
        parentNodeId: nodeType === 'INSTITUTION' ? values.parentUniversityId : null
      });

      if (response && response.status === "success") {
        toastService.success(`${nodeType === 'UNIVERSITY' ? 'University' : 'Institution'} added successfully`);

        const newRecord = {
          id: response.data.eduNodeId,
          name: response.data.nodeName,
          parentId: nodeType === 'INSTITUTION' ? values.parentUniversityId : undefined
        };

        onSuccess(newRecord);
        form.resetFields();
        onCancel();
      } else {
        toastService.error(response?.message || "Failed to add record");
      }
    } catch (error: any) {
      if (error.errorFields) {
        return;
      }
      toastService.error(error?.message || "Failed to add record");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title={`Add New ${nodeType === 'UNIVERSITY' ? 'University' : 'Institution'}`}
      open={open}
      onCancel={onCancel}
      onOk={handleSubmit}
      confirmLoading={loading}
      okText="Add"
      cancelText="Cancel"
      width={480}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        {/* For INSTITUTION: Show parent university selector first */}
        {nodeType === 'INSTITUTION' && (
          <Form.Item
            name="parentUniversityId"
            label="Select University"
            rules={[{ required: true, message: 'Please select a university' }]}
          >
            <Select
              placeholder="Select the parent university"
              showSearch
              filterOption={(input, option) =>
                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              options={universities.map(uni => ({
                value: uni.id,
                label: uni.name
              }))}
              notFoundContent={universities.length === 0 ? "No universities available. Please add a university first." : "No matching university"}
            />
          </Form.Item>
        )}

        {/* Name input */}
        <Form.Item
          name="name"
          label={nodeType === 'UNIVERSITY' ? 'University Name' : 'Institution Name'}
          rules={[
            { required: true, message: `Please enter ${nodeType === 'UNIVERSITY' ? 'university' : 'institution'} name` },
            { max: 200, message: 'Name is too long' }
          ]}
        >
          <Input
            placeholder={`Enter ${nodeType === 'UNIVERSITY' ? 'university' : 'institution'} name`}
            autoFocus={nodeType === 'UNIVERSITY'}
          />
        </Form.Item>

        {nodeType === 'INSTITUTION' && (
          <div className="add-edu-node-hint">
            <strong>Note:</strong> This institution will be linked to the selected university
          </div>
        )}
      </Form>
    </Modal>
  );
};

export default AddEduNodeModal;
