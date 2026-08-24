import React, { useState, useEffect } from "react";
import { toProperCase } from "../../../../../utils/stringUtils";
import { Modal, Button, Space, Form, Input, Switch, Select } from "antd";
import { SaveOutlined, CloseOutlined } from "@ant-design/icons";
import { Variable } from "../Variable";
import toastService from "../../../../../utils/toastService";
import { useAuth } from "../../../../../route/AppContext";
import { superAdmin } from "../../../../../services/api.services";



interface Props {
  open: boolean;
  mode: "add" | "edit";
  data?: Variable | null;
  onSave: (variable: Variable) => void;
  onCancel: () => void;
}

const AddEditVariableModal: React.FC<Props> = ({
  open,
  mode,
  data,
  onSave,
  onCancel,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const { user } = useAuth();

  useEffect(() => {
    if (open) {
      if (mode === "edit" && data) {
        form.setFieldsValue({
          variableName: data.variableName,
          type: data.type, // number
          status: data.status,
          // Map Booleans to "Yes"/"No" if you still want Selects, or use Switch
          // For now, let's stick to Select "Yes"/"No" as per previous design
          pf: data.pf ? "Yes" : "No",
          esi: data.esi ? "Yes" : "No",
          bonus: data.bonus ? "Yes" : "No",
          el: data.el ? "Yes" : "No",
          gratuity: data.gratuity ? "Yes" : "No",
          ot: data.ot ? "Yes" : "No",
        });
      } else {
        form.resetFields();
      }
    }
  }, [open, mode, data, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      const variablePayload = {
        variableName: values.variableName,
        type: values.type, // ensures number
        status: values.status,
        // Convert "Yes"/"No" back to boolean
        pf: values.pf === "Yes",
        esi: values.esi === "Yes",
        bonus: values.bonus === "Yes",
        el: values.el === "Yes",
        gratuity: values.gratuity === "Yes",
        ot: values.ot === "Yes",
      };

      let response;
      if (mode === "add") {
        response = await superAdmin.createVariable({
          ...variablePayload,
          createdBy: user?.org_id ?? 0,
        });
      } else {
        if (!data?.id) {
          toastService.error("Variable ID is missing");
          return;
        }
        response = await superAdmin.updateVariable(data.id, {
          ...variablePayload,
          createdDateTime: data.createdDateTime, // Preserve original creation time
          createdBy: data.createdBy,
          updatedBy: user?.org_id ?? 0,
        });
      }

      if (response.status === "success") {
        toastService.success(
          mode === "add"
            ? "Variable added successfully"
            : "Variable updated successfully"
        );
        onSave(response.data as Variable);
        onCancel();
      } else {
        toastService.error(response.message || "Operation save failed");
      }
    } catch (error: any) {
      if (error.errorFields) {
        return;
      }
      // Display the actual error message from the API (e.g., duplicate variable message)
      const errorMessage = error?.response?.data?.message || error?.message || "Variable save failed";
      toastService.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onCancel();
  };

  const typeValue = Form.useWatch("type", form);

  return (
    <Modal
      open={open}
      title={mode === "add" ? "Add Variable" : "Edit Variable"}
      onCancel={handleCancel}
      onOk={form.submit}
      okText={mode === "add" ? "Add" : "Save"}
      confirmLoading={loading}
      width={500}
      maskClosable={false}
      destroyOnHidden
      footer={
        <Space>
          <Button icon={<CloseOutlined />} onClick={handleCancel}>
            Cancel
          </Button>
          {mode === "add" && (
            <Button
              type="primary"
              icon={<SaveOutlined />}
              onClick={handleSubmit}
              loading={loading}
            >
              Add Variable
            </Button>
          )}
          {mode === "edit" && (
            <Button
              type="primary"
              icon={<SaveOutlined />}
              onClick={handleSubmit}
              loading={loading}
            >
              Save Changes
            </Button>
          )}
        </Space>
      }
    >
      <div style={{ maxHeight: '60vh', overflowY: 'auto', paddingRight: '8px' }}>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item
            name="variableName"
            label="Variable Name"
            rules={[{ required: true, message: "Enter variable name" }]}
          
                    normalize={toProperCase}>
            <Input disabled={mode === "edit"} />
          </Form.Item>

          <Form.Item
            name="type"
            label="Type"
            rules={[{ required: true, message: "Select type" }]}
          >
            <Select disabled={mode === "edit"} showSearch optionFilterProp="children">
              <Select.Option value={0}>Salary</Select.Option>
              <Select.Option value={1}>Incentive</Select.Option>
              <Select.Option value={2}>Deduction</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="status"
            label="Status"
            rules={[{ required: true, message: "Enter status" }]}
          >
            <Select showSearch optionFilterProp="children">
              <Select.Option value={1}>Active</Select.Option>
              <Select.Option value={0}>Inactive</Select.Option>
            </Select>
          </Form.Item>

          {/* Conditional Fields */}
          {(mode === "add" || mode === "edit") && (
            <>
              {/* Applicable for Salary (0) ONLY */}
              {typeValue === 0 && (
                <>
                  <Form.Item name="pf" label="PF" rules={[{ required: true, message: "Enter pf" }]}>
                    <Select><Select.Option value="Yes">Yes</Select.Option><Select.Option value="No">No</Select.Option></Select>
                  </Form.Item>
                </>
              )}

              {/* Applicable for Salary (0) OR Incentive (1) */}
              {(typeValue === 0 || typeValue === 1) && (
                <Form.Item name="esi" label="ESI" rules={[{ required: true, message: "Enter esi" }]}>
                  <Select><Select.Option value="Yes">Yes</Select.Option><Select.Option value="No">No</Select.Option></Select>
                </Form.Item>
              )}

              {/* Applicable for Salary (0) ONLY */}
              {typeValue === 0 && (
                <>
                  <Form.Item name="bonus" label="Bonus" rules={[{ required: true, message: "Enter bonus" }]}>
                    <Select><Select.Option value="Yes">Yes</Select.Option><Select.Option value="No">No</Select.Option></Select>
                  </Form.Item>
                  <Form.Item name="el" label="EL" rules={[{ required: true, message: "Enter el" }]}>
                    <Select><Select.Option value="Yes">Yes</Select.Option><Select.Option value="No">No</Select.Option></Select>
                  </Form.Item>
                  <Form.Item name="gratuity" label="Gratuity" rules={[{ required: true, message: "Enter gratuity" }]}>
                    <Select><Select.Option value="Yes">Yes</Select.Option><Select.Option value="No">No</Select.Option></Select>
                  </Form.Item>
                  <Form.Item name="ot" label="OT" rules={[{ required: true, message: "Enter ot" }]}>
                    <Select><Select.Option value="Yes">Yes</Select.Option><Select.Option value="No">No</Select.Option></Select>
                  </Form.Item>
                </>
              )}
            </>
          )}
        </Form>
      </div>
    </Modal>
  );
};

export default AddEditVariableModal;


